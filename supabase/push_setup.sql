-- Kilit ekranı (uygulama kapalıyken) Web Push bildirimleri için opsiyonel tablo
create table if not exists public.call_push_subscriptions (
  endpoint text primary key,
  channel_key text not null,
  client_id text not null,
  p256dh text not null,
  auth text not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_call_push_channel on public.call_push_subscriptions (channel_key);

alter table public.call_push_subscriptions enable row level security;

drop policy if exists "Allow anon upsert push subscriptions" on public.call_push_subscriptions;
create policy "Allow anon upsert push subscriptions"
  on public.call_push_subscriptions
  for insert
  to anon
  with check (true);

drop policy if exists "Allow anon update push subscriptions" on public.call_push_subscriptions;
create policy "Allow anon update push subscriptions"
  on public.call_push_subscriptions
  for update
  to anon
  using (true)
  with check (true);
