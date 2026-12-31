create schema if not exists private;

create table public.orgs (id uuid primary key default gen_random_uuid(), name text not null);
create table public.members (
  org_id uuid not null references public.orgs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (org_id, user_id)
);
create index on public.members (user_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs on delete cascade,
  source text not null, external_id text not null,
  name text not null, email text, notes text not null default '',
  unique (org_id, source, external_id), unique (id, org_id)
);
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs on delete cascade,
  customer_id uuid not null, source text not null, external_id text not null,
  number text not null, amount_due bigint not null check (amount_due >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'), due_date date not null,
  status text not null check (status in ('open', 'paid', 'void', 'uncollectible')),
  pay_url text, changed_at timestamptz not null,
  unique (org_id, source, external_id), unique (id, org_id),
  foreign key (customer_id, org_id) references public.customers (id, org_id) on delete cascade
);
create table public.policies (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs on delete cascade,
  title text not null, body text not null,
  search tsvector generated always as (to_tsvector('english', title || ' ' || body)) stored
);
create index on public.policies using gin (search);
create index on public.policies (org_id);

create table public.drafts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs on delete cascade,
  invoice_id uuid not null,
  stage text not null check (stage in ('friendly', 'firm', 'final')),
  status text not null default 'pending' check (status in ('pending', 'sending', 'sent', 'failed', 'dismissed')),
  subject text not null, body text not null, needs_human boolean not null, reason text not null default '',
  cost_usd numeric(10, 6) not null default 0, created_at timestamptz not null default now(),
  unique (invoice_id, stage),
  foreign key (invoice_id, org_id) references public.invoices (id, org_id) on delete cascade
);
create index on public.drafts (org_id, status);

-- Server only: row-level security is on and no policy grants access.
create table public.integration_tokens (
  org_id uuid not null references public.orgs on delete cascade,
  provider text not null, account_id text not null, refresh_token text not null,
  updated_at timestamptz not null default now(), primary key (org_id, provider)
);

alter table public.orgs enable row level security;
alter table public.members enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;
alter table public.policies enable row level security;
alter table public.drafts enable row level security;
alter table public.integration_tokens enable row level security;

-- Security definer avoids members' own policy calling itself.
create function private.my_orgs() returns setof uuid language sql stable security definer set search_path = '' as
$$ select org_id from public.members where user_id = (select auth.uid()) $$;
revoke all on function private.my_orgs() from public;
grant usage on schema private to authenticated;
grant execute on function private.my_orgs() to authenticated;

create policy "members read" on public.orgs for select to authenticated using (id in (select private.my_orgs()));
create policy "members read" on public.members for select to authenticated using (org_id in (select private.my_orgs()));
create policy "members read" on public.customers for select to authenticated using (org_id in (select private.my_orgs()));
create policy "members read" on public.invoices for select to authenticated using (org_id in (select private.my_orgs()));
create policy "members read" on public.policies for select to authenticated using (org_id in (select private.my_orgs()));
create policy "members read" on public.drafts for select to authenticated using (org_id in (select private.my_orgs()));
create policy "members update" on public.drafts for update to authenticated
  using (org_id in (select private.my_orgs())) with check (org_id in (select private.my_orgs()));

-- Users can change a draft's status and nothing else. Imports and drafts are written by the server.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.orgs, public.members, public.customers, public.invoices, public.policies, public.drafts to authenticated;
grant update (status) on public.drafts to authenticated;
grant all on all tables in schema public to service_role;

-- Safe to replay: older events, and anything that would reopen a closed invoice, change nothing.
create function public.import_invoice(p_org uuid, p jsonb) returns void language plpgsql set search_path = '' as $$
declare v_customer uuid;
begin
  insert into public.customers (org_id, source, external_id, name, email)
  values (p_org, p->>'source', p->>'customerExternalId', p->>'customerName', p->>'customerEmail')
  on conflict (org_id, source, external_id) do update set name = excluded.name, email = coalesce(excluded.email, customers.email)
  returning id into v_customer;

  insert into public.invoices (org_id, customer_id, source, external_id, number, amount_due, currency, due_date, status, pay_url, changed_at)
  values (p_org, v_customer, p->>'source', p->>'externalId', p->>'number', (p->>'amountDue')::bigint, p->>'currency',
          (p->>'dueDate')::date, p->>'status', p->>'payUrl', (p->>'changedAt')::timestamptz)
  on conflict (org_id, source, external_id) do update set
    customer_id = excluded.customer_id, number = excluded.number, amount_due = excluded.amount_due, currency = excluded.currency,
    due_date = excluded.due_date, status = excluded.status, pay_url = excluded.pay_url, changed_at = excluded.changed_at
  where excluded.changed_at > invoices.changed_at
     or (excluded.changed_at = invoices.changed_at and not (invoices.status <> 'open' and excluded.status = 'open'));
end $$;
revoke all on function public.import_invoice(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.import_invoice(uuid, jsonb) to service_role;
