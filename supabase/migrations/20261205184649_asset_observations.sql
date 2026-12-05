create table public.user_asset_notes (
  user_id uuid not null references auth.users (id) on delete cascade,
  asset_id uuid not null references public.assets (id) on delete cascade,
  note text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, asset_id),
  constraint user_asset_notes_note_length check (char_length(note) <= 5000)
);

alter table public.user_asset_notes enable row level security;

grant select, insert, update, delete on public.user_asset_notes to authenticated;
revoke all on public.user_asset_notes from anon;

create policy "users manage their own asset notes"
  on public.user_asset_notes
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
