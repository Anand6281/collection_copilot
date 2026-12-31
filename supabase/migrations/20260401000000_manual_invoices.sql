-- Lets members type in invoices, for businesses without Stripe or QuickBooks. Users still cannot write to customers or invoices directly.
create function public.add_invoice(p_customer text, p_email text, p_number text, p_amount bigint, p_currency text, p_due date, p_pay_url text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_customer uuid; v_id uuid; v_name text := trim(p_customer); v_email text := lower(trim(p_email)); v_number text := trim(p_number);
begin
  select org_id into v_org from public.members where user_id = (select auth.uid()) limit 1;
  if v_org is null then raise exception 'You do not belong to a company' using errcode = 'insufficient_privilege'; end if;
  if v_name is null or length(v_name) not between 1 and 120 or v_number is null or length(v_number) not between 1 and 50
     or v_email is null or length(v_email) > 254 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'
     or p_amount is null or p_amount <= 0 or p_due is null or (p_pay_url is not null and p_pay_url !~ '^https://\S+$')
  then raise exception 'Invalid invoice' using errcode = 'check_violation'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_org::text, 1)); -- a double click must not add it twice
  if exists (select 1 from public.invoices where org_id = v_org and lower(number) = lower(v_number))
  then raise exception 'Invoice number already used' using errcode = 'unique_violation'; end if;

  insert into public.customers (org_id, source, external_id, name, email) values (v_org, 'manual', v_email || '|' || lower(v_name), v_name, v_email)
  on conflict (org_id, source, external_id) do update set name = excluded.name returning id into v_customer;
  insert into public.invoices (org_id, customer_id, source, external_id, number, amount_due, currency, due_date, status, pay_url, changed_at)
  values (v_org, v_customer, 'manual', lower(v_number), v_number, p_amount, p_currency, p_due, 'open', p_pay_url, now()) returning id into v_id;
  return v_id;
end $$;

-- Only for invoices typed in by hand. Stripe and QuickBooks report their own payments.
create function public.mark_invoice_paid(p_id uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.invoices set status = 'paid', changed_at = now()
  where id = p_id and source = 'manual' and status = 'open' and org_id in (select private.my_orgs());
  return found;
end $$;

revoke all on function public.add_invoice(text, text, text, bigint, text, date, text), public.mark_invoice_paid(uuid) from public, anon;
grant execute on function public.add_invoice(text, text, text, bigint, text, date, text), public.mark_invoice_paid(uuid) to authenticated;
