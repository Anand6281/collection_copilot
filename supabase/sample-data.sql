-- Links your login to a company and adds sample data. Safe to run again.
-- First create your user in Supabase: Authentication > Users > Add user (tick Auto Confirm User).
do $$
declare
  v_email text := 'YOUR_EMAIL_HERE'; -- <<< put your login email here
  v_user uuid; v_org uuid; v_customer uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(v_email);
  if v_user is null then raise exception 'No user has the email %. Create it in Authentication > Users first.', v_email; end if;

  select org_id into v_org from public.members where user_id = v_user limit 1;
  if v_org is null then
    insert into public.orgs (name) values ('My company') returning id into v_org;
    insert into public.members (org_id, user_id) values (v_org, v_user);
  end if;

  if not exists (select 1 from public.policies where org_id = v_org) then
    insert into public.policies (org_id, title, body) values
      (v_org, 'Friendly reminders', 'First reminders assume the invoice was missed. Include the invoice number, amount and payment link.'),
      (v_org, 'Firm reminders', 'Firm reminders state how late the invoice is and ask for a payment date.'),
      (v_org, 'Disputes', 'If a customer disputes an invoice, a person must handle it. Flag it for a human.'),
      (v_org, 'Final reminders', 'Final reminders stay polite. Never mention legal action, collections agencies or late fees.');
  end if;
  if not exists (select 1 from public.documents where org_id = v_org) then
    insert into public.documents (org_id, title, body) values
      (v_org, 'New client onboarding', 'Create the client record on the day the contract is signed. Hold the kickoff call within five business days. The account manager owns onboarding until day 30.'),
      (v_org, 'Refund policy', 'Refunds under $500 can be approved by an account manager. Larger refunds need written approval from the finance lead. Refunds are paid within 10 business days.');
  end if;

  -- Sample customers use your own email, so any reminder you send comes to you.
  insert into public.customers (org_id, source, external_id, name, email, notes) values
    (v_org, 'sample', 'c1', 'Northwind Bakery', v_email, 'Usually pays within a week of a reminder.'),
    (v_org, 'sample', 'c2', 'Juniper Dental', v_email, 'Disputes the March line item. Account manager is talking to them.')
  on conflict (org_id, source, external_id) do nothing;
  insert into public.invoices (org_id, customer_id, source, external_id, number, amount_due, currency, due_date, status, pay_url, changed_at)
  select v_org, c.id, 'sample', x.id, x.number, x.amount, 'USD', current_date - x.late, 'open', 'https://pay.example.com/' || x.number, now()
  from (values ('i1', 'c1', 'INV-1041', 124000, 3), ('i2', 'c2', 'INV-1017', 45000, 30)) as x(id, customer, number, amount, late)
  join public.customers c on c.org_id = v_org and c.source = 'sample' and c.external_id = x.customer
  on conflict (org_id, source, external_id) do nothing;
end $$;

select o.name as company, u.email, (select count(*) from public.invoices i where i.org_id = o.id) as invoices
from public.members m join public.orgs o on o.id = m.org_id join auth.users u on u.id = m.user_id;
