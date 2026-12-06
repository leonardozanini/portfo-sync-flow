import { createClient } from "@supabase/supabase-js";

// ── Handler do cron — chamado pelo Vercel no último dia do mês ───────────────
//
// Reescrito pra corrigir dois problemas:
// 1. Performance: a versão anterior fazia uma consulta de câmbio SEPARADA pra
//    cada transação/posição em moeda estrangeira (N+1) — com dezenas de
//    lançamentos isso ficava lento o suficiente pra estourar o timeout do
//    Vercel, e o cron simplesmente parava de rodar silenciosamente. Agora
//    busca TODAS as taxas de uma vez só, no início.
// 2. Backfill: aceita um parâmetro opcional ?date=YYYY-MM-DD (ou uma lista de
//    datas) pra gerar snapshots de meses passados usando o PREÇO HISTÓRICO
//    daquele dia (não o preço de hoje) — só considera transações até aquela
//    data. Sem isso, "recuperar" um mês perdido usaria preço atual, o que
//    não é um valor realmente travado.

async function buildFxMap(supabaseAdmin: any, asOfDate: string): Promise<Map<string, number>> {
  const { data } = await supabaseAdmin
    .from("fx_rates")
    .select("base, quote, rate, rate_date")
    .lte("rate_date", asOfDate)
    .order("rate_date", { ascending: false })
    .limit(200); // margem generosa pra cobrir todas as moedas × alguns dias

  const map = new Map<string, number>();
  for (const row of (data ?? [])) {
    const key = `${row.base}->${row.quote}`;
    if (!map.has(key)) map.set(key, Number(row.rate)); // primeira ocorrência = mais recente (já ordenado)
  }
  return map;
}

function getRate(fxMap: Map<string, number>, from: string, to: string): number {
  if (from === to) return 1;
  return fxMap.get(`${from}->${to}`) ?? 1; // fallback conservador se realmente não achar nada
}

async function snapshotOneUser(supabaseAdmin: any, userId: string, asOfDate: string): Promise<boolean> {
  // Só transações até a data alvo — essencial pro backfill de meses passados
  const { data: txs } = await supabaseAdmin
    .from("transactions")
    .select("asset_id, tx_type, quantity, unit_price, fees, currency, occurred_at, created_at, metadata")
    .eq("user_id", userId)
    .lte("occurred_at", asOfDate)
    .order("occurred_at", { ascending: true })
    .order("created_at", { ascending: true });

  if (!txs?.length) return false;

  const fxMap = await buildFxMap(supabaseAdmin, asOfDate);
  const { data: adjustments } = await supabaseAdmin
    .from("crypto_average_price_adjustments")
    .select("asset_id, average_price, currency, adjusted_at, created_at")
    .eq("user_id", userId)
    .lte("adjusted_at", `${asOfDate}T23:59:59.999Z`)
    .order("adjusted_at", { ascending: true })
    .order("created_at", { ascending: true });

  // O patrimônio investido acompanha o custo médio das posições que continuam
  // abertas. Uma venda reduz esse custo pela quantidade vendida; o valor recebido
  // fica como caixa fora do cálculo, conforme a convenção do dashboard.
  type Position = { qty: number; invested: number; currency: string };
  type Event = { at: number; order: number; tx?: any; adjustment?: any };
  const eventsByAsset = new Map<string, Event[]>();
  let eventOrder = 0;
  for (const tx of txs) {
    const occurred = new Date(tx.occurred_at);
    const created = new Date(tx.created_at);
    if (!Number.isNaN(created.getTime())) {
      occurred.setUTCHours(created.getUTCHours(), created.getUTCMinutes(), created.getUTCSeconds(), created.getUTCMilliseconds());
    }
    const events = eventsByAsset.get(tx.asset_id) ?? [];
    events.push({ at: occurred.getTime(), order: eventOrder++, tx });
    eventsByAsset.set(tx.asset_id, events);
  }
  for (const adjustment of adjustments ?? []) {
    const events = eventsByAsset.get(adjustment.asset_id) ?? [];
    events.push({ at: new Date(adjustment.adjusted_at).getTime(), order: eventOrder++, adjustment });
    eventsByAsset.set(adjustment.asset_id, events);
  }

  const positions = new Map<string, Position>();
  for (const [assetId, events] of eventsByAsset) {
    events.sort((a, b) => a.at - b.at || a.order - b.order);
    const position: Position = { qty: 0, invested: 0, currency: "BRL" };
    for (const event of events) {
      if (event.adjustment) {
        if (position.qty > 0) {
          position.invested = Number(event.adjustment.average_price) * position.qty;
          position.currency = event.adjustment.currency;
        }
        continue;
      }
      const tx = event.tx;
      const qty = Number(tx.quantity);
      const price = Number(tx.unit_price);
      const fees = Number(tx.fees ?? 0);
      position.currency = tx.currency;
      if (tx.tx_type === "buy") {
        position.qty += qty;
        position.invested += qty * price + fees;
      } else if (tx.tx_type === "sell" && position.qty > 0) {
        const soldQty = Math.min(qty, position.qty);
        position.invested = Math.max(0, position.invested - (position.invested / position.qty) * soldQty);
        position.qty = Math.max(0, position.qty - soldQty);
      } else if (tx.tx_type === "transfer") {
        const feeQty = Number(tx.metadata?.fee_quantity ?? 0);
        position.qty = Math.max(0, position.qty - feeQty);
      }
    }
    positions.set(assetId, position);
  }
  const investedBRL = [...positions.values()].reduce((sum, position) => {
    if (position.qty <= 0) return sum;
    return sum + position.invested * getRate(fxMap, position.currency, "BRL");
  }, 0);

  // Preço de cada ativo NA DATA ALVO (histórico, não o mais recente hoje)
  const assetIds = [...positions.keys()];
  const { data: prices } = await supabaseAdmin
    .from("asset_prices")
    .select("asset_id, close_price, price_date")
    .in("asset_id", assetIds)
    .lte("price_date", asOfDate)
    .order("price_date", { ascending: false });

  const priceAsOf = new Map<string, number>();
  for (const p of (prices ?? [])) {
    if (!priceAsOf.has(p.asset_id)) priceAsOf.set(p.asset_id, Number(p.close_price));
  }

  let totalValueBRL = 0;
  for (const [assetId, pos] of positions) {
    if (pos.qty <= 0) continue;
    const price = priceAsOf.get(assetId) ?? 0;
    const rate = getRate(fxMap, pos.currency, "BRL");
    totalValueBRL += pos.qty * price * rate;
  }

  const pnlBRL = totalValueBRL - investedBRL;

  await supabaseAdmin.from("portfolio_snapshots").upsert({
    user_id: userId,
    snapshot_date: asOfDate,
    base_currency: "BRL",
    total_value: totalValueBRL,
    total_invested: investedBRL,
    pnl: pnlBRL,
  }, { onConflict: "user_id,snapshot_date" });

  return true;
}

export default async function handler(req: Request): Promise<Response> {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${cronSecret}`) {
      return new Response("Unauthorized", { status: 401 });
    }
  }

  try {
    const supabaseAdmin = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { persistSession: false } }
    );

    // Datas a processar: por padrão só hoje (uso normal do cron diário no
    // fim do mês); aceita ?dates=2026-06-30,2026-07-31 pra backfill manual.
    const url = new URL(req.url);
    const datesParam = url.searchParams.get("dates");
    const today = new Date().toISOString().slice(0, 10);
    const targetDates = datesParam ? datesParam.split(",").map(d => d.trim()) : [today];

    const { data: users } = await supabaseAdmin
      .from("transactions")
      .select("user_id")
      .not("user_id", "is", null);

    const uniqueUsers = [...new Set((users ?? []).map((u: any) => u.user_id))];
    let saved = 0;

    for (const date of targetDates) {
      for (const userId of uniqueUsers) {
        try {
          const ok = await snapshotOneUser(supabaseAdmin, userId, date);
          if (ok) saved++;
        } catch (e: any) {
          console.error(`[snapshot] erro para user ${userId} em ${date}:`, e.message);
        }
      }
    }

    console.log(`[snapshot-portfolio] ${saved} snapshot(s) salvos para ${targetDates.join(", ")}`);
    return Response.json({ ok: true, saved, dates: targetDates });
  } catch (err: any) {
    console.error("[snapshot-portfolio] erro:", err.message);
    return Response.json({ ok: false, error: err.message }, { status: 500 });
  }
}
