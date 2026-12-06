import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState, useEffect, useMemo } from "react";
import { queryOptions, useSuspenseQuery, useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Plus, TrendingUp, TrendingDown, Wallet, PiggyBank, Coins, LineChart as LineIcon,
  ChevronDown, ChevronUp, BarChart3, Settings2, ArrowUpRight, ArrowDownRight,
  CheckCircle2, XCircle, MoreHorizontal, GripVertical, Landmark, Building2, Bitcoin,
  Layers, ListOrdered, Trash2, Info, CircleAlert, SplitSquareHorizontal, Pencil, StickyNote, Loader2,
} from "lucide-react";
import {
  ResponsiveContainer, BarChart, Bar, Rectangle, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine,
  PieChart, Pie, Cell,
} from "recharts";
import { useDisplayCurrency } from "@/components/CurrencySwitcher";
import { convert, formatCryptoPrice, formatMoney, type Currency } from "@/lib/currency";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { NewTransactionDialog, type TxPreset } from "@/components/NewTransactionDialog";
import { AssetLotsDialog } from "@/components/AssetLotsDialog";
import { AssetLogo } from "@/components/AssetLogo";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { getPriceMovers, applyStockSplit } from "@/lib/portfolio.functions";
import { getDashboard, getDividendSyncQueue, syncAssetDividends, removeAssetFromPortfolio, updateCryptoAveragePrice, saveAssetNote, type AssetClass, type AssetGroup, type GroupedAsset } from "@/lib/portfolio.functions";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const dashboardQueryOptions = queryOptions({
  queryKey: ["dashboard"],
  queryFn: () => getDashboard(),
  staleTime: 30_000,
});

// ---------- Error fallback com retry automático de sessão ----------
function DashboardErrorFallback({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();

  const isAuthError =
    error.message?.toLowerCase().includes("unauthorized") ||
    error.message?.toLowerCase().includes("invalid") ||
    error.message?.toLowerCase().includes("expired");

  useEffect(() => {
    if (!isAuthError) return;

    let cancelled = false;

    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      if (data.session) {
        reset();
        router.invalidate();
      } else {
        router.navigate({ to: "/login", replace: true });
      }
    });

    return () => { cancelled = true; };
  }, [isAuthError, reset, router]);

  if (isAuthError) {
    return (
      <div className="grid min-h-[50vh] place-items-center text-muted-foreground text-sm">
        Atualizando sessão…
      </div>
    );
  }

  return (
    <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
      Não foi possível carregar o resumo: {error.message}
    </div>
  );
}

// ── Skeleton do Dashboard ────────────────────────────────────────────────────

function Shimmer({ className }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-md bg-muted/60 ${className ?? ""}`}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      {/* Destaque do patrimônio */}
      <div className="flex flex-col gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between md:p-6">
        <div className="space-y-2">
          <Shimmer className="h-3 w-24" />
          <Shimmer className="h-4 w-32" />
          <Shimmer className="h-10 w-48" />
        </div>
        <Shimmer className="h-11 w-48 rounded-xl" />
      </div>

      {/* Alocação por classe */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 overflow-hidden rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
            <Shimmer className="h-11 w-11 rounded-xl" />
            <div className="space-y-2">
              <Shimmer className="h-3 w-20" />
              <Shimmer className="h-5 w-28" />
              <Shimmer className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-border/70 bg-card p-5 shadow-sm">
            <Shimmer className="mb-4 h-1 w-full rounded-full" />
            <div className="flex items-center gap-3">
              <Shimmer className="h-11 w-11 rounded-xl" />
              <div className="space-y-1.5">
                <Shimmer className="h-4 w-32" />
                <Shimmer className="h-3 w-24" />
              </div>
            </div>
            <Shimmer className="mt-6 h-9 w-40" />
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Shimmer className="h-16 rounded-xl" />
              <Shimmer className="h-16 rounded-xl" />
            </div>
          </div>
        ))}
      </div>

      {/* Gráficos */}
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        {/* Evolução do Patrimônio */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <Shimmer className="h-5 w-44" />
            <Shimmer className="h-8 w-28 rounded-md" />
          </div>
          <div className="flex items-end gap-1.5 h-[260px] pt-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="flex-1 flex flex-col justify-end gap-0.5">
                <Shimmer
                  className="w-full rounded-t-md"
                  style={{ height: `${30 + Math.random() * 60}%` } as React.CSSProperties}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Ativos na Carteira */}
        <div className="rounded-xl border border-border bg-card p-5 space-y-4">
          <Shimmer className="h-5 w-36" />
          <div className="flex flex-col items-center gap-4">
            <Shimmer className="h-[180px] w-[180px] rounded-full" />
            <div className="w-full space-y-2.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Shimmer className="h-2.5 w-2.5 rounded-sm" />
                    <Shimmer className="h-3.5 w-24" />
                  </div>
                  <Shimmer className="h-3.5 w-10" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Maiores posições */}
      <div className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <Shimmer className="h-5 w-40" />
          <Shimmer className="h-4 w-20" />
        </div>
        <div className="divide-y divide-border/70">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 py-3">
              <Shimmer className="h-9 w-9 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Shimmer className="h-3.5 w-24" />
                <Shimmer className="h-2 w-full rounded-full" />
              </div>
              <div className="space-y-2 text-right">
                <Shimmer className="h-3.5 w-20" />
                <Shimmer className="h-3 w-12 ml-auto" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Meus Ativos */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Shimmer className="h-6 w-32" />
          <Shimmer className="h-5 w-8 rounded-full" />
        </div>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card overflow-hidden">
            {/* Cabeçalho do grupo */}
            <div className="flex items-center gap-4 px-4 py-3">
              <Shimmer className="h-4 w-4 rounded" />
              <Shimmer className="h-9 w-9 rounded-lg" />
              <Shimmer className="h-4 w-24" />
              <div className="hidden md:flex flex-1 items-center justify-around">
                {Array.from({ length: 5 }).map((_, j) => (
                  <div key={j} className="text-center space-y-1">
                    <Shimmer className="h-3 w-16 mx-auto" />
                    <Shimmer className="h-4 w-20 mx-auto" />
                  </div>
                ))}
              </div>
              <Shimmer className="h-8 w-8 rounded-md ml-auto" />
            </div>
            {/* Linhas da tabela */}
            <div className="border-t border-border divide-y divide-border/50">
              {Array.from({ length: i === 0 ? 3 : 2 }).map((_, j) => (
                <div key={j} className="flex items-center gap-4 px-4 py-3">
                  <div className="flex items-center gap-2 w-28">
                    <Shimmer className="h-7 w-7 rounded" />
                    <Shimmer className="h-4 w-16" />
                  </div>
                  <div className="flex-1 grid grid-cols-7 gap-3">
                    {Array.from({ length: 7 }).map((_, k) => (
                      <Shimmer key={k} className="h-4 w-full" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Resumo — Folio" }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(dashboardQueryOptions),
  component: Dashboard,
  pendingComponent: DashboardSkeleton,
  pendingMs: 0,
  pendingMinMs: 300,
  errorComponent: ({ error, reset }) => (
    <DashboardErrorFallback error={error} reset={reset} />
  ),
  notFoundComponent: () => <div>Não encontrado.</div>,
});

const CLASS_ICONS: Record<AssetClass, React.ComponentType<{ className?: string }>> = {
  stock: Landmark,
  reit: Building2,
  etf: Layers,
  stock_intl: Landmark,
  reit_intl: Building2,
  etf_intl: Layers,
  crypto: Bitcoin,
  fixed_income: PiggyBank,
  fund: Wallet,
  cash: Coins,
  other: Layers,
};

// ── Logo do ativo ────────────────────────────────────────────────────────────
const PIE_COLORS = [
  "#4F8EF7", "#7C5CFC", "#22C97A", "#C9A86A",
  "#38BDF8", "#F0465A", "#A78BFA", "#6B7A9A",
];
const ASSET_CLASS_LABEL: Record<AssetClass, string> = {
  stock: "Ações", reit: "FIIs", etf: "ETFs", stock_intl: "Stocks",
  reit_intl: "REITs", etf_intl: "ETFs Internacionais", crypto: "Criptomoedas",
  fixed_income: "Renda Fixa", fund: "Fundos", cash: "Caixa", other: "Outros",
};

// ── Onboarding Modal ──────────────────────────────────────────────────────────

const ONBOARDING_KEY = "folio_onboarding_done";

// ── Colunas configuráveis por classe de ativo ──────────────────────────────────
// Algumas colunas não fazem sentido pra certas classes (ex: DY/YoC/P-VP em cripto)
// — cada classe tem seu próprio padrão, e o usuário pode ligar/desligar por conta
// própria, salvo no navegador (localStorage), por classe.
const OPTIONAL_COLUMNS = [
  { key: "variation", label: "Variação" },
  { key: "yieldPct", label: "Rentabilidade" },
  { key: "dy", label: "DY (12m)" },
  { key: "yoc", label: "YoC" },
  { key: "priceToBook", label: "P/VP" },
  { key: "comprar", label: "Comprar?" },
] as const;
type OptionalColumnKey = typeof OPTIONAL_COLUMNS[number]["key"];

// Colunas que fazem sentido por padrão, por classe — dividendo/valor patrimonial
// não se aplicam a cripto, e P/VP só existe pra ações/FIIs B3.
const DEFAULT_COLUMNS_BY_CLASS: Record<string, Record<OptionalColumnKey, boolean>> = {
  stock: { variation: true, yieldPct: true, dy: true, yoc: true, priceToBook: true, comprar: true },
  reit: { variation: true, yieldPct: true, dy: true, yoc: true, priceToBook: true, comprar: true },
  etf: { variation: true, yieldPct: true, dy: false, yoc: false, priceToBook: false, comprar: true },
  stock_intl: { variation: true, yieldPct: true, dy: true, yoc: true, priceToBook: false, comprar: true },
  reit_intl: { variation: true, yieldPct: true, dy: true, yoc: true, priceToBook: false, comprar: true },
  etf_intl: { variation: true, yieldPct: true, dy: false, yoc: false, priceToBook: false, comprar: true },
  crypto: { variation: true, yieldPct: true, dy: false, yoc: false, priceToBook: false, comprar: true },
  fixed_income: { variation: false, yieldPct: true, dy: false, yoc: false, priceToBook: false, comprar: false },
  fund: { variation: true, yieldPct: true, dy: false, yoc: false, priceToBook: false, comprar: true },
  cash: { variation: false, yieldPct: false, dy: false, yoc: false, priceToBook: false, comprar: false },
  other: { variation: true, yieldPct: true, dy: false, yoc: false, priceToBook: false, comprar: true },
};

function columnsStorageKey(assetClass: string) {
  return `folio_columns_${assetClass}`;
}

function useColumnVisibility(assetClass: string) {
  const defaults = DEFAULT_COLUMNS_BY_CLASS[assetClass] ?? DEFAULT_COLUMNS_BY_CLASS.other;
  const [columns, setColumns] = useState<Record<OptionalColumnKey, boolean>>(() => {
    if (typeof window === "undefined") return defaults;
    try {
      const saved = localStorage.getItem(columnsStorageKey(assetClass));
      return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
    } catch {
      return defaults;
    }
  });

  const toggle = (key: OptionalColumnKey) => {
    setColumns(prev => {
      const next = { ...prev, [key]: !prev[key] };
      try { localStorage.setItem(columnsStorageKey(assetClass), JSON.stringify(next)); } catch {}
      return next;
    });
  };

  return { columns, toggle };
}

const STEPS = [
  {
    icon: "📥",
    title: "Adicione seus lançamentos",
    description:
      "Registre suas compras e vendas de ações, FIIs, ETFs, criptomoedas e outros ativos. O Folio busca os preços automaticamente e calcula seu patrimônio em tempo real.",
    action: "Ir para Lançamentos",
    to: "/transactions",
  },
  {
    icon: "💰",
    title: "Registre seus proventos",
    description:
      "Cadastre dividendos, rendimentos de FIIs e JCP recebidos. Você pode importar por PDF, colar o extrato da corretora ou adicionar manualmente.",
    action: "Ir para Proventos",
    to: "/proventos",
  },
  {
    icon: "🎯",
    title: "Defina sua estratégia",
    description:
      "Escolha uma estratégia de alocação (KRAKEN, ARCA, All Weather ou personalize a sua) e veja em tempo real quanto rebalancear em cada classe de ativo.",
    action: "Ir para Estratégia",
    to: "/estrategia",
  },
];

function OnboardingModal({
  open,
  onClose,
  onAddFirst,
}: {
  open: boolean;
  onClose: () => void;
  onAddFirst: () => void;
}) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const handleClose = () => {
    if (typeof window !== "undefined") localStorage.setItem(ONBOARDING_KEY, "1");
    onClose();
  };

  const handleNext = () => {
    if (isLast) {
      handleClose();
    } else {
      setStep((s) => s + 1);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl">
        {/* Header âmbar */}
        <div className="rounded-t-2xl bg-primary/10 px-6 pt-6 pb-4 text-center border-b border-border">
          <div className="mb-2 text-4xl">{current.icon}</div>
          <h2 className="text-lg font-bold text-foreground">Bem-vindo ao Folio!</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Veja como aproveitar ao máximo sua carteira consolidada.
          </p>
        </div>

        {/* Conteúdo do passo */}
        <div className="px-6 py-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-xl">
              {current.icon}
            </div>
            <h3 className="font-semibold text-foreground">{current.title}</h3>
          </div>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {current.description}
          </p>
        </div>

        {/* Indicadores de passo */}
        <div className="flex justify-center gap-2 pb-2">
          {STEPS.map((_, i) => (
            <button
              key={i}
              onClick={() => setStep(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === step ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"
              }`}
            />
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-border">
          <button
            onClick={handleClose}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Pular introdução
          </button>
          <div className="flex gap-2">
            {step > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)}>
                Voltar
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                if (step === 0) {
                  handleClose();
                  onAddFirst();
                } else {
                  handleNext();
                }
              }}
            >
              {step === 0 ? "Adicionar primeiro ativo" : isLast ? "Começar!" : "Próximo"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Dashboard() {
  const { currency } = useDisplayCurrency();
  const [open, setOpen] = useState(false);
  const [preset, setPreset] = useState<TxPreset | undefined>(undefined);
  const [lotsAsset, setLotsAsset] = useState<{ id: string; symbol: string } | null>(null);
  const [moversOpen, setMoversOpen] = useState(false);
  const [otherAllocationOpen, setOtherAllocationOpen] = useState(false);
  const [topPositionsOpen, setTopPositionsOpen] = useState(false);
  const [splitAsset, setSplitAsset] = useState<{ id: string; symbol: string } | null>(null);
  const [averagePriceAsset, setAveragePriceAsset] = useState<{ id: string; symbol: string; avgPrice: number; currency: string } | null>(null);
  const [noteAsset, setNoteAsset] = useState<{ id: string; symbol: string; note: string } | null>(null);
  const { data } = useSuspenseQuery(dashboardQueryOptions);
  const qc = useQueryClient();

  const [removeAsset, setRemoveAsset] = useState<{ assetId: string; symbol: string; currentPrice: number; currency: string; qty: number } | null>(null);
  const [equityPeriod, setEquityPeriod] = useState<"6" | "12" | "24">("12");
  const [equityAssetClass, setEquityAssetClass] = useState<AssetClass | "all">("all");

  // Onboarding: mostra só se carteira vazia e nunca viu antes
  const isEmptyPortfolio = data.groups.length === 0;
  const neverSeen = typeof window !== "undefined"
    ? !localStorage.getItem(ONBOARDING_KEY)
    : false;
  const [showOnboarding, setShowOnboarding] = useState(isEmptyPortfolio && neverSeen);

  const openNew = (p?: TxPreset) => { setPreset(p); setOpen(true); };
  const openLots = (a: { id: string; symbol: string }) => setLotsAsset(a);
  const scrollToAssetClass = (assetClass: AssetClass) => {
    document.getElementById(`asset-group-${assetClass}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const getQueueFn = useServerFn(getDividendSyncQueue);
  const syncAssetFn = useServerFn(syncAssetDividends);
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const queue = await getQueueFn();
        for (const asset of queue) {
          await syncAssetFn({ data: asset }).catch(() => {});
        }
      } catch { /* silent */ }
    }, 3000);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const channel = supabase
      .channel("dashboard-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "transactions" },
        () => qc.invalidateQueries({ queryKey: ["dashboard"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "asset_prices" },
        () => qc.invalidateQueries({ queryKey: ["dashboard"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "crypto_average_price_adjustments" },
        () => qc.invalidateQueries({ queryKey: ["dashboard"] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [qc]);

  const t = data.totalsBRL;
  const total = convert(t.patrimonio, currency);
  const invested = convert(t.invested, currency);
  const pnl = total - invested;
  const dividends = convert(t.dividends12m, currency);
  const totalAssets = data.groups.reduce((a, g) => a + g.assets.length, 0);
  const topPositions = useMemo(
    () => data.groups.flatMap((group) => group.assets)
      .sort((a, b) => b.balanceBRL - a.balanceBRL)
      .slice(0, 3),
    [data.groups],
  );
  const allocationKpis = useMemo(() => {
    const definitions = [
      { title: "Ações", classes: ["stock", "stock_intl"] as AssetClass[], icon: Landmark, tone: "blue" },
      { title: "FIIs", classes: ["reit", "reit_intl"] as AssetClass[], icon: Building2, tone: "violet" },
      { title: "Renda Fixa", classes: ["fixed_income"] as AssetClass[], icon: PiggyBank, tone: "green" },
      { title: "ETFs", classes: ["etf", "etf_intl"] as AssetClass[], icon: Layers, tone: "amber" },
      { title: "Criptomoedas", classes: ["crypto"] as AssetClass[], icon: Bitcoin, tone: "blue" },
      { title: "Fundos", classes: ["fund"] as AssetClass[], icon: Layers, tone: "violet" },
      { title: "Caixa", classes: ["cash"] as AssetClass[], icon: PiggyBank, tone: "green" },
      { title: "Outros ativos", classes: ["other"] as AssetClass[], icon: Layers, tone: "amber" },
    ];
    const ranked = definitions.map((definition) => {
      const groups = data.groups.filter((group) => definition.classes.includes(group.assetClass));
      const valueBRL = groups.reduce((sum, group) => sum + group.totalValueBRL, 0);
      const positions = groups.flatMap((group) => group.assets)
        .filter((asset) => asset.balanceBRL > 0)
        .sort((a, b) => b.balanceBRL - a.balanceBRL);
      return {
        ...definition,
        valueBRL,
        positions,
      };
    }).filter((item) => item.valueBRL > 0).sort((a, b) => b.valueBRL - a.valueBRL);
    const topClasses = ranked.slice(0, 3);
    const topClassTitles = new Set(topClasses.map((item) => item.title));
    const remainingClasses = definitions.filter((item) => !topClassTitles.has(item.title));
    const otherClassNames = remainingClasses.flatMap((item) => item.classes);
    const otherGroups = data.groups.filter((group) => otherClassNames.includes(group.assetClass));
    const otherPositions = otherGroups.flatMap((group) => group.assets)
      .filter((asset) => asset.balanceBRL > 0)
      .sort((a, b) => b.balanceBRL - a.balanceBRL);
    const otherValueBRL = otherGroups.reduce((sum, group) => sum + group.totalValueBRL, 0);
    const withPositionDetails = (item: typeof ranked[number]) => ({
      ...item,
      pct: t.patrimonio > 0 ? (item.valueBRL / t.patrimonio) * 100 : 0,
      topPositions: item.positions.slice(0, 3),
      remainingPositions: item.positions.slice(3),
      remainingValueBRL: item.positions.slice(3).reduce((sum, asset) => sum + asset.balanceBRL, 0),
      details: [],
    });
    return [
      ...topClasses.map((item, index) => withPositionDetails({ ...item, tone: (["blue", "violet", "green"] as const)[index] })),
      {
        title: "Outros",
        classes: otherClassNames,
        icon: Layers,
        tone: "amber",
        valueBRL: otherValueBRL,
        pct: t.patrimonio > 0 ? (otherValueBRL / t.patrimonio) * 100 : 0,
        topPositions: otherPositions.slice(0, 3),
        remainingPositions: otherPositions.slice(3),
        remainingValueBRL: otherPositions.slice(3).reduce((sum, asset) => sum + asset.balanceBRL, 0),
        details: remainingClasses.map((definition) => ({
          label: definition.title,
          valueBRL: data.groups
            .filter((group) => definition.classes.includes(group.assetClass))
            .reduce((sum, group) => sum + group.totalValueBRL, 0),
        })).filter((item) => item.valueBRL > 0),
      },
    ];
  }, [data.groups, t.patrimonio]);
  const otherAllocationDetails = allocationKpis.find((item) => item.title === "Outros")?.details ?? [];
  const otherAllocationTotalBRL = allocationKpis.find((item) => item.title === "Outros")?.valueBRL ?? 0;

  return (
    <div className="space-y-6">
      {/* Onboarding */}
      <OnboardingModal
        open={showOnboarding}
        onClose={() => setShowOnboarding(false)}
        onAddFirst={() => { setShowOnboarding(false); openNew(); }}
      />

      <div className="flex flex-col gap-5 rounded-2xl border border-border/70 bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between md:p-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Visão geral</p>
          <div>
            <p className="text-sm font-medium text-muted-foreground">Patrimônio total</p>
            <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums text-foreground sm:text-5xl">
              {formatMoney(total, currency)}
            </p>
          </div>
        </div>
        <Button onClick={() => openNew()} size="lg" className="h-11 rounded-xl folio-gradient px-5 text-white shadow-sm border-0 hover:opacity-90">
          <Plus className="mr-2 h-4 w-4" />Adicionar Lançamento
        </Button>
        <NewTransactionDialog open={open} onOpenChange={setOpen} preset={preset} />
        <PriceMoversDialog open={moversOpen} onOpenChange={setMoversOpen} />
        <StockSplitDialog asset={splitAsset} onClose={() => setSplitAsset(null)} />
        <CryptoAveragePriceDialog asset={averagePriceAsset} onClose={() => setAveragePriceAsset(null)} />
        <AssetNoteDialog asset={noteAsset} onClose={() => setNoteAsset(null)} />
        <Dialog open={otherAllocationOpen} onOpenChange={setOtherAllocationOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Composição de Outros</DialogTitle>
              <DialogDescription>
                “Outros” reúne classes que não aparecem nos cards próprios: ETFs, cripto, fundos, caixa e outros ativos.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-1">
              {otherAllocationDetails.map((item) => {
                const share = otherAllocationTotalBRL > 0 ? (item.valueBRL / otherAllocationTotalBRL) * 100 : 0;
                return (
                  <div key={item.assetClass} className="flex items-center justify-between gap-4 rounded-lg px-3 py-2 hover:bg-muted/40">
                    <span className="text-sm">{item.label}</span>
                    <span className="text-right">
                      <span className="block text-sm font-medium tabular-nums">{formatMoney(convert(item.valueBRL, currency), currency)}</span>
                      <span className="text-xs text-muted-foreground">{share.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% de Outros</span>
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between border-t pt-3 text-sm font-semibold">
              <span>Total de Outros</span>
              <span className="tabular-nums">{formatMoney(convert(otherAllocationTotalBRL, currency), currency)}</span>
            </div>
          </DialogContent>
        </Dialog>
        <AssetLotsDialog
          open={!!lotsAsset}
          onOpenChange={(v) => !v && setLotsAsset(null)}
          assetId={lotsAsset?.id ?? null}
          symbol={lotsAsset?.symbol}
        />
        <RemoveAssetDialog
          asset={removeAsset}
          open={!!removeAsset}
          onOpenChange={(v) => !v && setRemoveAsset(null)}
        />
      </div>

      {/* Alocação por classe */}
      <section aria-label="Alocação do patrimônio por classe de ativo" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {allocationKpis.map((item) => {
          const presentation = {
            blue: { bar: "bg-blue-500", iconTone: "bg-blue-500/10 text-blue-600" },
            violet: { bar: "bg-violet-500", iconTone: "bg-violet-500/10 text-violet-600" },
            green: { bar: "bg-emerald-500", iconTone: "bg-emerald-500/10 text-emerald-600" },
            amber: { bar: "bg-amber-500", iconTone: "bg-amber-500/10 text-amber-600" },
          }[item.tone];
          return (
            <Card key={item.title} className="relative overflow-hidden rounded-2xl border-border/70 bg-card shadow-sm">
              <div className={`absolute inset-x-0 top-0 h-1 ${presentation.bar}`} />
              <CardContent className="flex items-center gap-3 p-4">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${presentation.iconTone}`}>
                  <item.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className="truncate text-sm text-muted-foreground">{item.title}</p>
                    {item.title === "Outros" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
                        aria-label="Ver o que está incluído em Outros"
                        title="Ver composição de Outros"
                        onClick={() => setOtherAllocationOpen(true)}
                      >
                        <CircleAlert className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-lg font-semibold tabular-nums">{formatMoney(convert(item.valueBRL, currency), currency)}</p>
                  <p className="text-xs text-muted-foreground">{item.pct.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% do patrimônio</p>
                  {(item.topPositions.length > 0 || item.remainingValueBRL > 0) && (
                    <div className="mt-3 space-y-1.5 border-t border-border/60 pt-2.5">
                      {item.topPositions.map((asset) => (
                        <div key={asset.assetId} className="flex items-center justify-between gap-2 text-xs">
                          <span className="min-w-0 truncate text-muted-foreground" title={`${asset.symbol} · ${ASSET_CLASS_LABEL[asset.assetClass]}`}>
                            {asset.symbol}<span className="ml-1 opacity-70">· {ASSET_CLASS_LABEL[asset.assetClass]}</span>
                          </span>
                          <span className="shrink-0 font-medium tabular-nums">{formatMoney(convert(asset.balanceBRL, currency), currency)}</span>
                        </div>
                      ))}
                      {item.remainingValueBRL > 0 && item.remainingPositions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => scrollToAssetClass(item.remainingPositions[0].assetClass)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 border-t border-border/40 pt-1.5 text-left text-xs hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          aria-label={`Ver demais posições de ${ASSET_CLASS_LABEL[item.remainingPositions[0].assetClass]}`}
                          title="Ir para os ativos desta classe"
                        >
                          <span className="inline-flex items-center gap-1 text-primary underline-offset-2 hover:underline">Demais posições<ArrowDownRight className="h-3 w-3" /></span>
                          <span className="shrink-0 font-medium tabular-nums">{formatMoney(convert(item.remainingValueBRL, currency), currency)}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:gap-5">
        <KpiCard
          icon={Coins}
          title="Lucro total"
          value={formatMoney(pnl, currency)}
          valueTone={pnl >= 0 ? "success" : "destructive"}
          twoCols={[
            { label: "Ganho de Capital", value: formatMoney(pnl, currency), tone: pnl >= 0 ? "success" : "destructive" },
            { label: "Dividendos Recebidos", value: formatMoney(dividends, currency) },
          ]}
          onClick={() => setMoversOpen(true)}
          rightSlot={
            <span title="Clique para ver as maiores altas e baixas da sua carteira">
              <Info className="h-4 w-4 text-muted-foreground/60" />
            </span>
          }
        />
        <KpiCard
          icon={PiggyBank}
          title="Proventos Recebidos (12M)"
          value={formatMoney(dividends, currency)}
          accent="green"
          subLabel="Total"
          subValue={formatMoney(dividends, currency)}
        />
        <KpiCard
          icon={LineIcon}
          title="Rentabilidade"
          value={`${t.yieldPct >= 0 ? "+" : ""}${t.yieldPct.toFixed(2)}%`}
          accent="violet"
          valueTone={t.yieldPct >= 0 ? "success" : "destructive"}
          twoCols={[
            {
              label: "Lucro/Prejuízo",
              value: formatMoney(pnl, currency),
              tone: pnl >= 0 ? "success" : "destructive",
            },
            {
              label: "Valor investido",
              value: formatMoney(invested, currency),
            },
          ]}
        />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between space-y-0">
            <CardTitle className="text-base">Evolução do Patrimônio</CardTitle>
            <div className="flex gap-2">
              <Select value={equityPeriod} onValueChange={(v) => setEquityPeriod(v as "6" | "12" | "24")}>
                <SelectTrigger className="h-8 w-[120px] text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="6">6 Meses</SelectItem>
                  <SelectItem value="12">12 Meses</SelectItem>
                  <SelectItem value="24">24 Meses</SelectItem>
                </SelectContent>
              </Select>
              <Select value={equityAssetClass} onValueChange={(v) => setEquityAssetClass(v as AssetClass | "all")}>
                <SelectTrigger className="h-8 w-[170px] text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os tipos</SelectItem>
                  {[...new Set(data.equityByAssetClass.map((point) => point.assetClass).filter((value): value is AssetClass => value !== "all"))].map((assetClass) => (
                    <SelectItem key={assetClass} value={assetClass}>{ASSET_CLASS_LABEL[assetClass]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="h-[320px]">
            {data.equityByAssetClass.length === 0 ? (
              <EmptyChart label="Adicione lançamentos para ver a evolução." />
            ) : (() => {
              const monthsToShow = parseInt(equityPeriod);
              const selectedEquity = data.equityByAssetClass
                .filter((point) => point.assetClass === equityAssetClass)
                .slice(-monthsToShow);
              const equityData = selectedEquity.map((point) => {
                const aplicado = convert(point.aplicado, currency);
                const patrimonio = point.patrimonio == null ? null : convert(point.patrimonio, currency);
                const ganho = patrimonio == null ? null : patrimonio - aplicado;
                return {
                  date: point.date,
                  aplicado,
                  patrimonio,
                  ganho,
                  valorizacao: ganho != null && ganho > 0 ? ganho : 0,
                  desvalorizacao: ganho != null && ganho < 0 ? ganho : 0,
                  complete: point.complete,
                };
              });
              const CustomTooltip = ({ active, payload, label }: any) => {
                if (!active || !payload?.length) return null;
                const row = equityData.find(d => d.date === label);
                if (!row) return null;
                const { aplicado, patrimonio, ganho } = row;
                return (
                  <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 8, padding: "10px 14px", minWidth: 210, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}>
                    <p style={{ color: "#374151", fontSize: 12, marginBottom: 8, fontWeight: 700 }}>{label}</p>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 2, background: ganho != null && ganho < 0 ? "#F0465A" : "#22B978", display: "inline-block", flexShrink: 0 }} />
                      <span style={{ color: "#6b7280", fontSize: 12 }}>Patrimônio</span>
                      <span style={{ color: "#111827", fontSize: 12, fontWeight: 600, marginLeft: "auto" }}>{patrimonio == null ? "Sem cotação histórica" : formatMoney(patrimonio, currency)}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 2, background: "#22B978", display: "inline-block", flexShrink: 0 }} />
                      <span style={{ color: "#6b7280", fontSize: 12 }}>Valor aplicado</span>
                      <span style={{ color: "#111827", fontSize: 12, fontWeight: 600, marginLeft: "auto" }}>{formatMoney(aplicado, currency)}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 2, background: ganho != null && ganho >= 0 ? "#22C97A" : "#F0465A", display: "inline-block", flexShrink: 0 }} />
                      <span style={{ color: "#6b7280", fontSize: 12 }}>Lucro/Prejuízo</span>
                      <span style={{ color: ganho != null && ganho >= 0 ? "#22C97A" : "#F0465A", fontSize: 12, fontWeight: 600, marginLeft: "auto" }}>{ganho == null ? "—" : formatMoney(ganho, currency)}</span>
                    </div>
                  </div>
                );
              };
              return (
                <>
                  <div className="mb-2 flex items-center gap-4 text-xs">
                    <LegendDot color="rgba(34,185,120,0.5)" label="Valorização de capital" />
                    <LegendDot color="#22B978" label="Capital aportado" />
                    <LegendDot color="rgba(240,70,90,0.5)" label="Desvalorização de capital" />
                  </div>
                  <ResponsiveContainer width="100%" height="90%">
                    <BarChart data={equityData} margin={{ top: 8, right: 4, left: 0, bottom: 4 }} barCategoryGap="18%" stackOffset="sign">
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                      <XAxis dataKey="date" fontSize={11} stroke="var(--color-muted-foreground)" axisLine={false} tickLine={false} />
                      <YAxis fontSize={11} stroke="var(--color-muted-foreground)" axisLine={false} tickLine={false}
                        domain={["auto", "auto"]}
                        tickFormatter={(v) => formatMoney(Number(v), currency).replace(/[,.]00$/, "")} />
                      <Tooltip content={<CustomTooltip />} cursor={{ stroke: "var(--color-border)", strokeWidth: 1 }} />
                      <ReferenceLine y={0} stroke="var(--color-muted-foreground)" strokeOpacity={0.5} />
                      <Bar dataKey="aplicado" name="Capital aportado" stackId="equity" fill="#22B978" shape={(props: any) => <Rectangle {...props} radius={props.payload?.valorizacao > 0 ? [0, 0, 0, 0] : [4, 4, 0, 0]} />} isAnimationActive={false} />
                      <Bar dataKey="valorizacao" name="Valorização de capital" stackId="equity" fill="#22B978" fillOpacity={0.48} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                      <Bar dataKey="desvalorizacao" name="Desvalorização de capital" stackId="equity" fill="#F0465A" fillOpacity={0.48} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </>
              );
            })()}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ativos na Carteira</CardTitle>
          </CardHeader>
          <CardContent className="h-auto min-h-[320px]">
            {data.allocation.length === 0 ? (
              <EmptyChart label="Sem ativos ainda." />
            ) : (
              <div className="flex h-full flex-col items-center gap-4 sm:flex-row">
                <div className="h-[220px] w-full sm:h-[260px] sm:w-1/2 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
                      <Pie data={data.allocation} dataKey="pct" nameKey="name"
                        innerRadius="55%" outerRadius="90%" paddingAngle={2} strokeWidth={0}>
                        {data.allocation.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v: number) => `${v.toFixed(2)}%`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="w-full flex-1 space-y-1.5 text-sm">
                  {data.allocation.map((a, i) => (
                    <li key={a.assetClass} className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="h-2.5 w-2.5 rounded-sm shrink-0" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                        <span className="truncate text-muted-foreground">{a.name}</span>
                      </span>
                      <span className="tabular-nums font-medium">{a.pct.toFixed(2)}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Maiores posições */}
      <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-sm">
        <Collapsible open={topPositionsOpen} onOpenChange={setTopPositionsOpen}>
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div>
              <CardTitle className="text-base">Maiores posições</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">Os ativos com maior peso na carteira</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="shrink-0">{topPositions.length} ativos</Badge>
              <CollapsibleTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={topPositionsOpen ? "Ocultar maiores posições" : "Mostrar maiores posições"}>
                  <ChevronDown className={`h-4 w-4 transition-transform ${topPositionsOpen ? "rotate-180" : ""}`} />
                </Button>
              </CollapsibleTrigger>
            </div>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="pt-0">
              {topPositions.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">Adicione ativos para ver suas maiores posições.</div>
              ) : (
                <div className="divide-y divide-border/70">
                  {topPositions.map((asset, index) => {
                    const pct = t.patrimonio > 0 ? (asset.balanceBRL / t.patrimonio) * 100 : 0;
                    return (
                      <button
                        key={asset.assetId}
                        type="button"
                        onClick={() => openLots({ id: asset.assetId, symbol: asset.symbol })}
                        className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        aria-label={`Ver lançamentos de ${asset.symbol}, ${formatMoney(convert(asset.balanceBRL, currency), currency)}, ${pct.toFixed(1)}% da carteira`}
                      >
                        <div className="relative">
                          <AssetLogo symbol={asset.symbol} assetClass={asset.assetClass} cmcId={asset.cmcId} logoUrl={asset.logoUrl} size={36} />
                          <span className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full border border-card bg-muted text-[9px] font-semibold text-muted-foreground">
                            {index + 1}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2">
                            <span className="truncate text-sm font-semibold">{asset.symbol}</span>
                            <span className="truncate text-xs text-muted-foreground">{asset.name ?? asset.symbol}</span>
                          </div>
                          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.max(0, Math.min(pct, 100))}%` }} />
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="whitespace-nowrap text-sm font-semibold tabular-nums">{formatMoney(convert(asset.balanceBRL, currency), currency)}</div>
                          <div className="mt-1 text-xs tabular-nums text-muted-foreground">{pct.toFixed(1)}% da carteira</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>


      {/* Meus Ativos */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">
          Meus Ativos <span className="text-muted-foreground">({totalAssets})</span>
        </h2>
        {data.groups.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">
            Nenhum ativo na carteira ainda.{" "}
            <button className="underline text-foreground" onClick={() => openNew()}>Adicionar lançamento</button>.
          </CardContent></Card>
        ) : (
          <div className="space-y-3">
            {data.groups.map((g) => (
              <AssetGroupCard key={g.assetClass} group={g} currency={currency}
                onAdd={(p) => openNew(p)} onShowLots={openLots} onRemove={setRemoveAsset}
                onSplit={setSplitAsset} onEditAveragePrice={setAveragePriceAsset}
                onEditNote={(asset) => setNoteAsset(asset)} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function countryFlag(country: string): string {
  const flags: Record<string, string> = {
    BR: "🇧🇷", US: "🇺🇸", EU: "🇪🇺", GB: "🇬🇧",
    JP: "🇯🇵", DE: "🇩🇪", FR: "🇫🇷", CN: "🇨🇳",
    CA: "🇨🇦", AU: "🇦🇺", WORLD: "🌐",
  };
  return flags[country?.toUpperCase()] ?? "🏳️";
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="grid h-full place-items-center text-sm text-muted-foreground">{label}</div>
  );
}

function KpiCard({
  icon: Icon, title, value, valueTone, delta, subLabel, subValue, subValueTone, twoCols, rightSlot, onClick, accent,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  value: string;
  valueTone?: "success" | "destructive";
  delta?: number;
  subLabel?: string;
  subValue?: string;
  subValueTone?: "success" | "destructive";
  twoCols?: { label: string; value: string; tone?: "success" | "destructive" }[];
  rightSlot?: React.ReactNode;
  onClick?: () => void;
  accent?: "blue" | "green" | "violet";
}) {
  const toneCls = valueTone === "success" ? "text-success" : valueTone === "destructive" ? "text-destructive" : "text-foreground";
  const resolvedAccent = accent ?? (valueTone === "success" ? "green" : valueTone === "destructive" ? "rose" : "blue");
  const accents = {
    blue: {
      bar: "bg-blue-500",
      icon: "bg-blue-500/10 text-blue-500",
      glow: "bg-blue-500/10",
      surface: "bg-blue-500/[0.045]",
    },
    green: {
      bar: "bg-emerald-500",
      icon: "bg-emerald-500/10 text-emerald-500",
      glow: "bg-emerald-500/10",
      surface: "bg-emerald-500/[0.045]",
    },
    violet: {
      bar: "bg-violet-500",
      icon: "bg-violet-500/10 text-violet-500",
      glow: "bg-violet-500/10",
      surface: "bg-violet-500/[0.045]",
    },
    rose: {
      bar: "bg-rose-500",
      icon: "bg-rose-500/10 text-rose-500",
      glow: "bg-rose-500/10",
      surface: "bg-rose-500/[0.045]",
    },
  } as const;
  const colors = accents[resolvedAccent];

  return (
    <Card
      onClick={onClick}
      onKeyDown={(event) => {
        if (!onClick || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        onClick();
      }}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `${title}. Clique para ver mais detalhes da carteira.` : undefined}
      className={`group relative h-full overflow-hidden rounded-2xl border-border/70 bg-card shadow-sm ${onClick ? "cursor-pointer transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" : ""}`}
    >
      <div className={`absolute inset-x-0 top-0 h-1 ${colors.bar}`} />
      <div className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-2xl ${colors.glow}`} />

      <CardContent className="relative flex h-full flex-col p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${colors.icon}`}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">Visão consolidada</p>
            </div>
          </div>
          {rightSlot}
        </div>

        <div className={`mt-6 break-words text-[clamp(1.65rem,2.4vw,2.25rem)] font-bold leading-none tracking-tight tabular-nums ${toneCls}`}>{value}</div>

        {typeof delta === "number" && delta !== 0 && (
          <div className={`mt-3 inline-flex w-fit items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
            delta >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
          }`}>
            {delta >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
            {delta.toFixed(2)}%
          </div>
        )}

        {twoCols ? (
          <div className={`mt-auto grid grid-cols-2 gap-2 pt-5`}>
            {twoCols.map((item) => (
              <div key={item.label} className={`min-w-0 rounded-xl px-3 py-2.5 ${colors.surface}`}>
                <p className="min-h-8 text-[11px] leading-4 text-muted-foreground">{item.label}</p>
                <p className={`mt-1 truncate text-sm font-semibold tabular-nums ${
                  item.tone === "success" ? "text-success" : item.tone === "destructive" ? "text-destructive" : "text-foreground"
                }`}>{item.value}</p>
              </div>
            ))}
          </div>
        ) : subValue !== undefined ? (
          <div className={`mt-auto pt-5`}>
            <div className={`rounded-xl px-3 py-2.5 ${colors.surface}`}>
              {subLabel && <p className="text-[11px] text-muted-foreground">{subLabel}</p>}
              <p className={`mt-1 text-sm font-semibold tabular-nums ${
                subValueTone === "success" ? "text-success" : subValueTone === "destructive" ? "text-destructive" : "text-foreground"
              }`}>{subValue}</p>
            </div>
          </div>
        ) : <div className="mt-auto pt-5" />}
      </CardContent>
    </Card>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  );
}

// ---------- RemoveAssetDialog ----------
function RemoveAssetDialog({
  asset,
  open,
  onOpenChange,
}: {
  asset: { assetId: string; symbol: string; currentPrice: number; currency: string; qty: number } | null;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const qc = useQueryClient();
  const removeFn = useServerFn(removeAssetFromPortfolio);
  const [pending, setPending] = useState<"delete" | "sell" | null>(null);

  if (!asset) return null;

  const handle = async (mode: "delete" | "sell") => {
    setPending(mode);
    try {
      await removeFn({ data: { assetId: asset.assetId, mode } });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["asset-lots"] });
      toast.success(
        mode === "sell"
          ? `Venda de ${asset.symbol} registrada e ativo removido.`
          : `${asset.symbol} e todos os lançamentos foram excluídos.`
      );
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao remover ativo");
    } finally {
      setPending(null);
    }
  };

  const fmtPrice = (v: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: asset.currency }).format(v);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="w-[90vw] max-w-sm p-6" style={{ zIndex: 9999 }}>
        {/* Título */}
        <AlertDialogHeader className="mb-3">
          <AlertDialogTitle className="flex items-center gap-2 text-base">
            <Trash2 className="h-4 w-4 text-destructive shrink-0" />
            Remover {asset.symbol} da carteira
          </AlertDialogTitle>
          <AlertDialogDescription className="text-sm text-muted-foreground">
            Escolha como deseja remover este ativo:
          </AlertDialogDescription>
        </AlertDialogHeader>

        {/* Card de informações */}
        <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm mb-4">
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">Quantidade</span>
            <span className="font-medium tabular-nums">
              {asset.qty.toLocaleString("pt-BR", { maximumFractionDigits: 8 })}
            </span>
          </div>
          <div className="flex justify-between py-1">
            <span className="text-muted-foreground">Preço atual</span>
            <span className="font-medium tabular-nums">{fmtPrice(asset.currentPrice)}</span>
          </div>
          <div className="flex justify-between py-1 border-t border-border mt-1 pt-2">
            <span className="text-muted-foreground">Valor de venda</span>
            <span className="font-semibold tabular-nums">{fmtPrice(asset.qty * asset.currentPrice)}</span>
          </div>
        </div>

        {/* Botões — sempre empilhados verticalmente */}
        <div className="flex flex-col gap-2">
          <Button
            className="w-full bg-amber-500 hover:bg-amber-600 text-white"
            disabled={!!pending}
            onClick={() => handle("sell")}
          >
            {pending === "sell"
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              : <TrendingDown className="mr-2 h-4 w-4" />}
            Registrar venda
          </Button>
          <Button
            variant="outline"
            className="w-full border-destructive/40 text-destructive hover:bg-destructive/10"
            disabled={!!pending}
            onClick={() => handle("delete")}
          >
            {pending === "delete"
              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              : <Trash2 className="mr-2 h-4 w-4" />}
            Excluir permanentemente
          </Button>
          <AlertDialogCancel disabled={!!pending} className="w-full mt-1">
            Cancelar
          </AlertDialogCancel>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function AssetGroupCard({
  group, currency, onAdd, onShowLots, onRemove, onSplit, onEditAveragePrice, onEditNote,
}: {
  group: AssetGroup;
  currency: Currency;
  onAdd: (preset?: TxPreset) => void;
  onShowLots: (a: { id: string; symbol: string }) => void;
  onRemove: (a: { assetId: string; symbol: string; currentPrice: number; currency: string; qty: number }) => void;
  onSplit: (a: { id: string; symbol: string }) => void;
  onEditAveragePrice: (a: { id: string; symbol: string; avgPrice: number; currency: string }) => void;
  onEditNote: (a: { id: string; symbol: string; note: string }) => void;
}) {
  const [open, setOpen] = useState(true);
  const Icon = CLASS_ICONS[group.assetClass] ?? Layers;
  const { columns, toggle } = useColumnVisibility(group.assetClass);

  return (
    <Card id={`asset-group-${group.assetClass}`} className="overflow-hidden scroll-mt-24">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-muted/40 transition">
            <GripVertical className="h-4 w-4 text-muted-foreground/50 shrink-0" />
            <span className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-background shrink-0">
              <Icon className="h-4 w-4" />
            </span>
            <div className="font-semibold min-w-[140px] flex items-baseline gap-1.5">
              {group.label}
              <span className="text-sm font-normal text-muted-foreground">({group.assets.length})</span>
            </div>
            <div className="hidden md:flex flex-1 items-center justify-around text-sm">
              <StatMini label="Valor total" value={formatMoney(convert(group.totalValueBRL, currency), currency)} />
              <StatMini label="Variação" value={`${group.variation.toFixed(2)}%`}
                tone={group.variation >= 0 ? "success" : "destructive"} />
              <StatMini label="Rentabilidade" value={`${group.yieldPct.toFixed(2)}%`}
                tone={group.yieldPct >= 0 ? "success" : "destructive"} />
              <StatMini label="% na carteira" value={`${group.pctWallet.toFixed(0)}%`} />
            </div>
            <span className="ml-auto grid h-8 w-8 place-items-center rounded-md border border-border bg-background">
              {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="border-t border-border">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Ativo</TableHead>
                    <TableHead className="text-right">Quant.</TableHead>
                    <TableHead className="text-right">Preço Médio</TableHead>
                    <TableHead className="text-right">Preço Atual</TableHead>
                    {columns.variation && <TableHead className="text-right">Variação</TableHead>}
                    {columns.yieldPct && <TableHead className="text-right">Rentabilidade</TableHead>}
                    {columns.dy && <TableHead className="text-right">DY (12m)</TableHead>}
                    {columns.yoc && <TableHead className="text-right">YoC</TableHead>}
                    {columns.priceToBook && <TableHead className="text-right">P/VP</TableHead>}
                    <TableHead className="text-right">Saldo</TableHead>
                    <TableHead className="text-right">% Carteira</TableHead>
                    {columns.comprar && <TableHead className="text-center">Comprar?</TableHead>}
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {group.assets.map((a) => (
                    <AssetRow key={a.assetId} a={a} currency={currency}
                      groupValue={group.totalValueBRL} columns={columns}
                      onAdd={onAdd} onShowLots={onShowLots} onRemove={onRemove} onSplit={onSplit}
                      onEditAveragePrice={onEditAveragePrice} onEditNote={onEditNote} />
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-muted/30 px-4 py-3">
              <Button variant="outline" size="sm">
                <BarChart3 className="mr-2 h-4 w-4" />Gráficos
              </Button>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Settings2 className="mr-2 h-4 w-4" />Editar colunas
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-56 p-2">
                  <p className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                    Colunas — {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {OPTIONAL_COLUMNS.map((col) => (
                      <label
                        key={col.key}
                        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm cursor-pointer hover:bg-muted/60"
                      >
                        <Checkbox
                          checked={columns[col.key]}
                          onCheckedChange={() => toggle(col.key)}
                        />
                        {col.label}
                      </label>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
              <Button size="sm" onClick={() => onAdd()}>
                <Plus className="mr-2 h-4 w-4" />Adicionar Lançamento
              </Button>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

function parseAveragePriceInput(value: string): number {
  const normalized = value.trim().replace(/\s/g, "");
  if (!normalized) return Number.NaN;

  const lastComma = normalized.lastIndexOf(",");
  const lastDot = normalized.lastIndexOf(".");
  if (lastComma >= 0 && lastDot >= 0) {
    return Number(lastComma > lastDot
      ? normalized.replace(/\./g, "").replace(",", ".")
      : normalized.replace(/,/g, ""));
  }
  return Number(lastComma >= 0 ? normalized.replace(",", ".") : normalized);
}

function formatAveragePriceInput(value: number | undefined): string {
  if (value == null || !Number.isFinite(value)) return "";
  return new Intl.NumberFormat("pt-BR", {
    useGrouping: false,
    maximumFractionDigits: 18,
  }).format(value);
}

function CryptoAveragePriceDialog({
  asset, onClose,
}: {
  asset: { id: string; symbol: string; avgPrice: number; currency: string } | null;
  onClose: () => void;
}) {
  const [averagePrice, setAveragePrice] = useState(() => formatAveragePriceInput(asset?.avgPrice));
  const qc = useQueryClient();
  const updateFn = useServerFn(updateCryptoAveragePrice);
  const mutation = useMutation({
    mutationFn: updateFn,
    onSuccess: () => {
      toast.success("Preço médio atualizado");
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      if (asset) qc.invalidateQueries({ queryKey: ["asset-lots", asset.id] });
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  useEffect(() => {
    setAveragePrice(formatAveragePriceInput(asset?.avgPrice));
  }, [asset?.id, asset?.avgPrice]);

  const parsedPrice = parseAveragePriceInput(averagePrice);

  return (
    <Dialog open={!!asset} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar preço médio — {asset?.symbol}</DialogTitle>
          <DialogDescription>
            Corrija o custo médio da posição atual. Os lançamentos originais permanecem no histórico; compras e vendas futuras passam a usar o ajuste.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5 py-2">
          <Label htmlFor="crypto-average-price">Preço médio ({asset?.currency})</Label>
          <Input
            id="crypto-average-price"
            type="text"
            inputMode="decimal"
            value={averagePrice}
            onChange={(event) => setAveragePrice(event.target.value)}
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>Cancelar</Button>
          <Button
            onClick={() => asset && mutation.mutate({ data: { assetId: asset.id, averagePrice: parsedPrice } })}
            disabled={!asset || !Number.isFinite(parsedPrice) || parsedPrice <= 0 || mutation.isPending}
          >
            {mutation.isPending ? "Salvando…" : "Salvar preço médio"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AssetNoteDialog({
  asset, onClose,
}: {
  asset: { id: string; symbol: string; note: string } | null;
  onClose: () => void;
}) {
  const [note, setNote] = useState(asset?.note ?? "");
  const qc = useQueryClient();
  const saveFn = useServerFn(saveAssetNote);
  const mutation = useMutation({
    mutationFn: saveFn,
    onSuccess: () => {
      toast.success("Observações salvas");
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  useEffect(() => {
    setNote(asset?.note ?? "");
  }, [asset?.id, asset?.note]);

  return (
    <Dialog open={!!asset} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Minhas observações — {asset?.symbol}</DialogTitle>
          <DialogDescription>
            Anotação privada da sua carteira. Ela fica separada dos lançamentos e do histórico do ativo.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          <Label htmlFor="asset-observation">Observações</Label>
          <Textarea
            id="asset-observation"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Escreva aqui uma nota sobre este ativo…"
            maxLength={5000}
            rows={7}
            autoFocus
          />
          <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>Deixe vazio para remover a observação existente.</span>
            <span className="tabular-nums">{note.length}/5000</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>Cancelar</Button>
          <Button
            onClick={() => asset && mutation.mutate({ data: { assetId: asset.id, note } })}
            disabled={!asset || mutation.isPending}
          >
            {mutation.isPending ? "Salvando…" : "Salvar observações"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AssetRow({
  a, currency, groupValue, columns, onAdd, onShowLots, onRemove, onSplit, onEditAveragePrice, onEditNote,
}: {
  a: GroupedAsset; currency: Currency; groupValue: number;
  columns: Record<OptionalColumnKey, boolean>;
  onAdd: (preset?: TxPreset) => void;
  onShowLots: (a: { id: string; symbol: string }) => void;
  onRemove: (a: { assetId: string; symbol: string; currentPrice: number; currency: string; qty: number }) => void;
  onSplit: (a: { id: string; symbol: string }) => void;
  onEditAveragePrice: (a: { id: string; symbol: string; avgPrice: number; currency: string }) => void;
  onEditNote: (a: { id: string; symbol: string; note: string }) => void;
}) {
  const pctInGroup = groupValue > 0 ? (a.balanceBRL / groupValue) * 100 : 0;
  return (
    <TableRow>
      <TableCell>
        <div className="flex items-center gap-2">
          <AssetLogo symbol={a.symbol} assetClass={a.assetClass} cmcId={a.cmcId} logoUrl={a.logoUrl} size={28} />
          <div className="flex flex-col leading-tight">
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="font-medium hover:underline text-left"
                onClick={() => onShowLots({ id: a.assetId, symbol: a.symbol })}
              >
                {a.symbol}
              </button>
              {a.note?.trim() && <StickyNote className="h-3 w-3 text-primary" aria-label="Este ativo tem observações" title="Este ativo tem observações" />}
            </div>
            <span className="text-[11px] text-muted-foreground" title={a.country}>
              {countryFlag(a.country)}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className="text-right tabular-nums">{a.qty.toLocaleString("pt-BR", { maximumFractionDigits: 8 })}</TableCell>
      <TableCell className="text-right tabular-nums" title={a.averagePriceAdjusted ? "Preço médio ajustado manualmente; os lançamentos originais permanecem inalterados." : undefined}>
        <span className="inline-flex items-center justify-end gap-1">
          {a.assetClass === "crypto" ? formatCryptoPrice(a.avgPrice, a.currency) : formatMoney(a.avgPrice, a.currency)}
          {a.averagePriceAdjusted && <Pencil className="h-3 w-3 text-muted-foreground" aria-label="Preço médio ajustado" />}
        </span>
      </TableCell>
      <TableCell className="text-right tabular-nums">{a.assetClass === "crypto" ? formatCryptoPrice(a.currentPrice, a.currency) : formatMoney(a.currentPrice, a.currency)}</TableCell>
      {columns.variation && (
        <TableCell className="text-right">
          <VariationPill
            value={a.variation}
            moneyAmount={(a.currentPrice - a.avgPrice) * a.qty}
            assetCurrency={a.currency as Currency}
            displayCurrency={currency}
          />
        </TableCell>
      )}
      {columns.yieldPct && (
        <TableCell className="text-right"><Pill value={a.yieldPct} suffix="%" arrow /></TableCell>
      )}
      {columns.dy && (
        <TableCell className="text-right tabular-nums text-muted-foreground">
          {a.dy > 0 ? (
            <span title={a.dyEstimated ? "Anualizado — menos de 12 meses de histórico de proventos disponível" : undefined}>
              {a.dyEstimated && <span className="text-primary">~</span>}{a.dy.toFixed(2)}%
            </span>
          ) : "—"}
        </TableCell>
      )}
      {columns.yoc && (
        <TableCell className="text-right tabular-nums text-muted-foreground">
          {a.yoc > 0 ? (
            <span title={a.dyEstimated ? "Anualizado — menos de 12 meses de histórico de proventos disponível" : undefined}>
              {a.dyEstimated && <span className="text-primary">~</span>}{a.yoc.toFixed(2)}%
            </span>
          ) : "—"}
        </TableCell>
      )}
      {columns.priceToBook && (
        <TableCell className="text-right tabular-nums text-muted-foreground">
          {a.priceToBook != null ? a.priceToBook.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}
        </TableCell>
      )}
      <TableCell className="text-right tabular-nums">{formatMoney(convert(a.balanceBRL, currency), currency)}</TableCell>
      <TableCell className="text-right tabular-nums">{pctInGroup.toFixed(2)}%</TableCell>
      {columns.comprar && (
        <TableCell className="text-center">
          {a.currentPrice <= a.avgPrice ? (
            <Badge variant="outline" className="border-success/40 text-success">
              <CheckCircle2 className="mr-1 h-3 w-3" />Sim
            </Badge>
          ) : (
            <Badge variant="outline" className="border-destructive/40 text-destructive">
              <XCircle className="mr-1 h-3 w-3" />Não
            </Badge>
          )}
        </TableCell>
      )}
      <TableCell className="text-right">
        <div className="flex items-center justify-end gap-1">
          {a.assetClass === "crypto" && (
            <Button
              variant="outline"
              size="sm"
              className="h-7 gap-1 px-2 text-xs"
              aria-label={`Editar preço médio de ${a.symbol}`}
              onClick={() => onEditAveragePrice({
                id: a.assetId, symbol: a.symbol, avgPrice: a.avgPrice, currency: a.currency,
              })}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Editar PM</span>
              <span className="xl:hidden">PM</span>
            </Button>
          )}
          <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={() => onAdd({
              symbol: a.symbol, assetClass: a.assetClass, currency: a.currency, lockAsset: true,
            })}>
              <Plus className="mr-2 h-4 w-4" />
              Adicionar lançamento de {a.symbol}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onEditNote({ id: a.assetId, symbol: a.symbol, note: a.note ?? "" })}>
              <StickyNote className="mr-2 h-4 w-4" />
              Minhas observações
            </DropdownMenuItem>
            {a.assetClass === "crypto" && (
              <DropdownMenuItem onClick={() => onEditAveragePrice({
                id: a.assetId, symbol: a.symbol, avgPrice: a.avgPrice, currency: a.currency,
              })}>
                <Pencil className="mr-2 h-4 w-4" />
                Editar preço médio
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onShowLots({ id: a.assetId, symbol: a.symbol })}>
              <ListOrdered className="mr-2 h-4 w-4" />
              Ver lançamentos detalhados
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onSplit({ id: a.assetId, symbol: a.symbol })}>
              <SplitSquareHorizontal className="mr-2 h-4 w-4" />
              Desdobramento / Grupamento
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive focus:bg-destructive/10"
              onClick={() => {
                // Aguarda o DropdownMenu fechar antes de abrir o AlertDialog
                setTimeout(() => onRemove({
                  assetId: a.assetId,
                  symbol: a.symbol,
                  currentPrice: a.currentPrice,
                  currency: a.currency,
                  qty: a.qty,
                }), 100);
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Remover {a.symbol} da carteira
            </DropdownMenuItem>
          </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  );
}

function StatMini({ label, value, tone }: { label: string; value: string; tone?: "success" | "destructive" }) {
  const cls = tone === "success" ? "text-success" : tone === "destructive" ? "text-destructive" : "";
  return (
    <div className="text-center">
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className={`text-sm font-medium tabular-nums ${cls}`}>{value}</div>
    </div>
  );
}

function Pill({ value, suffix = "", arrow = false }: { value: number; suffix?: string; arrow?: boolean }) {
  const pos = value >= 0;
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium tabular-nums ${
      pos ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
    }`}>
      {value.toFixed(2)}{suffix}
      {arrow ? (pos ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />)
            : (pos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />)}
    </span>
  );
}

// Pill de variação com popover — ao passar o mouse (desktop) ou tocar (mobile),
// mostra quanto aquela % representa em valor monetário, na moeda de exibição do Folio.
function VariationPill({
  value, moneyAmount, assetCurrency, displayCurrency,
}: {
  value: number; moneyAmount: number; assetCurrency: Currency; displayCurrency: Currency;
}) {
  const pos = value >= 0;
  const converted = convert(moneyAmount, displayCurrency, assetCurrency);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="inline-block">
          <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium tabular-nums cursor-pointer transition-opacity hover:opacity-80 ${
            pos ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
          }`}>
            {value.toFixed(2)}%
            {pos ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-auto px-3 py-2 text-xs" side="top">
        <p className="text-muted-foreground">Essa variação representa</p>
        <p className={`font-semibold tabular-nums ${pos ? "text-success" : "text-destructive"}`}>
          {pos ? "+" : ""}{formatMoney(converted, displayCurrency)}
        </p>
      </PopoverContent>
    </Popover>
  );
}

// ── Maiores Altas / Maiores Baixas ────────────────────────────────────────────

function PriceMoversDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { currency } = useDisplayCurrency();
  const [period, setPeriod] = useState<"day" | "week" | "month">("day");
  const getMoversFn = useServerFn(getPriceMovers);

  const { data, isLoading } = useQuery({
    queryKey: ["price-movers", period],
    queryFn: () => getMoversFn({ data: { period } }),
    enabled: open,
    staleTime: 60_000,
  });

  const PERIOD_LABEL = { day: "Dia", week: "Semana", month: "Mês" };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Maiores Altas e Baixas</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2">
          {(["day", "week", "month"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                period === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-muted/70"
              }`}
            >
              {PERIOD_LABEL[p]}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">Carregando…</div>
        ) : !data || (data.gainers.length === 0 && data.losers.length === 0) ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Sem dados suficientes pra esse período ainda.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-success mb-2">📈 Maiores Altas</p>
              <div className="space-y-1.5">
                {data.gainers.length === 0 && (
                  <p className="text-xs text-muted-foreground">Nenhuma alta no período.</p>
                )}
                {data.gainers.map((m) => (
                  <div key={m.assetId} className="flex items-center justify-between gap-2 rounded-lg bg-success/5 px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AssetLogo symbol={m.symbol} assetClass={m.assetClass} size={22} />
                      <span className="font-mono text-sm font-semibold truncate">{m.symbol}</span>
                    </div>
                    <span className="text-sm font-bold text-success shrink-0">+{m.changePct.toFixed(2)}%</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-destructive mb-2">📉 Maiores Baixas</p>
              <div className="space-y-1.5">
                {data.losers.length === 0 && (
                  <p className="text-xs text-muted-foreground">Nenhuma baixa no período.</p>
                )}
                {data.losers.map((m) => (
                  <div key={m.assetId} className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AssetLogo symbol={m.symbol} assetClass={m.assetClass} size={22} />
                      <span className="font-mono text-sm font-semibold truncate">{m.symbol}</span>
                    </div>
                    <span className="text-sm font-bold text-destructive shrink-0">{m.changePct.toFixed(2)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <p className="text-xs text-muted-foreground pt-2 border-t border-border">
          Comparação entre o preço de fechamento mais recente e o fechamento de referência do período — atualizado 1x ao dia.
        </p>
      </DialogContent>
    </Dialog>
  );
}

// ── Desdobramento / Grupamento de Ações ────────────────────────────────────────

function StockSplitDialog({ asset, onClose }: { asset: { id: string; symbol: string } | null; onClose: () => void }) {
  const [fromQty, setFromQty] = useState("1");
  const [toQty, setToQty] = useState("2");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [applyToAll, setApplyToAll] = useState(true);
  const [loading, setLoading] = useState(false);
  const applySplitFn = useServerFn(applyStockSplit);
  const qc = useQueryClient();

  useEffect(() => {
    if (asset) {
      setFromQty("1");
      setToQty("2");
      setEffectiveDate("");
      setApplyToAll(true);
    }
  }, [asset?.id]);

  const from = parseFloat(fromQty.replace(",", ".")) || 0;
  const to = parseFloat(toQty.replace(",", ".")) || 0;
  const multiplier = from > 0 ? to / from : 0;
  const isSplit = multiplier > 1;
  const isReverse = multiplier > 0 && multiplier < 1;

  const handleApply = async () => {
    if (!asset) return;
    if (from <= 0 || to <= 0) { toast.error("Informe as duas quantidades da proporção"); return; }
    setLoading(true);
    try {
      const result = await applySplitFn({
        data: {
          assetId: asset.id,
          fromQty: from,
          toQty: to,
          effectiveDate: applyToAll ? null : (effectiveDate || null),
        },
      });
      toast.success(`${result.updated} lançamento(s) de ${asset.symbol} ajustado(s)!`);
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao aplicar o desdobramento/grupamento");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={!!asset} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SplitSquareHorizontal className="h-4 w-4 text-primary" />
            Desdobramento / Grupamento — {asset?.symbol}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <p className="text-sm text-muted-foreground">
            Ajusta retroativamente todos os seus lançamentos desse ativo — a quantidade e o preço médio
            mudam, mas o valor total investido continua o mesmo.
          </p>

          <div className="rounded-lg bg-muted/40 p-3">
            <p className="text-xs text-muted-foreground mb-2">Proporção (cada X ações antigas viram Y novas)</p>
            <div className="flex items-center gap-2">
              <Input value={fromQty} onChange={(e) => setFromQty(e.target.value)} className="w-20 text-center" inputMode="decimal" />
              <span className="text-sm text-muted-foreground shrink-0">ação(ões) antiga(s) →</span>
              <Input value={toQty} onChange={(e) => setToQty(e.target.value)} className="w-20 text-center" inputMode="decimal" />
              <span className="text-sm text-muted-foreground shrink-0">nova(s)</span>
            </div>
            {multiplier > 0 && (
              <p className="mt-2 text-xs">
                {isSplit && <span className="text-success">Desdobramento — quantidade × {multiplier.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}, preço médio ÷ {multiplier.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}</span>}
                {isReverse && <span className="text-destructive">Grupamento (inplit) — quantidade × {multiplier.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}, preço médio ÷ {multiplier.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}</span>}
                {multiplier === 1 && <span className="text-muted-foreground">Proporção 1:1 — não altera nada</span>}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={applyToAll} onChange={(e) => setApplyToAll(e.target.checked)} className="rounded" />
              Aplicar em todos os lançamentos desse ativo (mais comum)
            </label>
            {!applyToAll && (
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Só lançamentos até a data (inclusive)</label>
                <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Button onClick={handleApply} disabled={loading || multiplier === 1 || multiplier === 0} className="flex-1">
              {loading ? "Aplicando…" : "Aplicar"}
            </Button>
            <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
