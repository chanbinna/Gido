-- Supabase > SQL Editor 에 붙여넣고 한 번 실행하세요.
create table if not exists public.topics (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, name text not null, color text not null, "order" int not null default 0,
  primary key (user_id, id));
create table if not exists public.prayers (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, topic text not null default '', text text not null, date date not null, at bigint not null,
  primary key (user_id, id));
create table if not exists public.sessions (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, topic text not null default '', date date not null, start bigint not null, sec int not null check (sec > 0),
  primary key (user_id, id));
create table if not exists public.settings (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null, data jsonb not null,
  primary key (user_id, id));
create index if not exists prayers_by_date on public.prayers (user_id, date);
create index if not exists sessions_by_date on public.sessions (user_id, date);

do $$ declare t text; begin
  foreach t in array array['topics','prayers','sessions','settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
