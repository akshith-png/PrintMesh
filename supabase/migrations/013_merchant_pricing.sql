alter table public.merchants
  add column if not exists pricing jsonb;
