create table public.leads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs on delete cascade,
  company text not null check (length(company) between 1 and 120), domain text not null, email text not null, contact_name text not null default '',
  status text not null default 'new' check (status in ('new', 'researching', 'research_failed', 'ready', 'sending', 'sent', 'failed', 'dismissed')),
  research jsonb, score int check (score between 0 and 100),
  claimed_at timestamptz, created_at timestamptz not null default now(),
  unique (org_id, email)
);
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs on delete cascade,
  title text not null, body text not null check (length(body) <= 2000),
  search tsvector generated always as (to_tsvector('english', title || ' ' || body)) stored,
  created_at timestamptz not null default now()
);
create index on public.documents using gin (search);
create index on public.documents (org_id);
create table public.subscriptions (
  org_id uuid primary key references public.orgs on delete cascade,
  stripe_customer_id text not null, status text not null, updated_at timestamptz not null default now()
);

alter table public.leads enable row level security;
alter table public.documents enable row level security;
alter table public.subscriptions enable row level security;

create policy "members read" on public.leads for select to authenticated using (org_id in (select private.my_orgs()));
create policy "members add" on public.leads for insert to authenticated with check (org_id in (select private.my_orgs()));
create policy "members update" on public.leads for update to authenticated
  using (org_id in (select private.my_orgs())) with check (org_id in (select private.my_orgs()));
create policy "members read" on public.documents for select to authenticated using (org_id in (select private.my_orgs()));
create policy "members add" on public.documents for insert to authenticated with check (org_id in (select private.my_orgs()));
create policy "members read" on public.subscriptions for select to authenticated using (org_id in (select private.my_orgs()));

-- Research, scores and billing are written by the server only.
revoke all on public.leads, public.documents, public.subscriptions from anon, authenticated;
grant select on public.leads, public.documents, public.subscriptions to authenticated;
grant insert (org_id, company, domain, email, contact_name), update (status, claimed_at) on public.leads to authenticated;
grant insert (org_id, title, body) on public.documents to authenticated;
grant all on public.leads, public.documents, public.subscriptions to service_role;
