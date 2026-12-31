-- Proves the security rules by acting as real roles. Everything is rolled back.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id) values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
insert into public.orgs values ('10000000-0000-0000-0000-000000000000', 'A'), ('20000000-0000-0000-0000-000000000000', 'B');
insert into public.members values ('10000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a'),
                                  ('20000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000b');
create function pg_temp.inv(id text, status text, at text) returns jsonb language sql as $$ select jsonb_build_object(
  'source','stripe','externalId',id,'customerExternalId','c','customerName','C','customerEmail','c@x.example','number',id,
  'amountDue',100,'currency','USD','dueDate','2026-01-01','status',status,'payUrl',null,'changedAt',at) $$;

set local role service_role;
select public.import_invoice('10000000-0000-0000-0000-000000000000', pg_temp.inv('a1', 'paid', '2026-01-02'));
select public.import_invoice('10000000-0000-0000-0000-000000000000', pg_temp.inv('a1', 'open', '2026-01-02'));
select public.import_invoice('10000000-0000-0000-0000-000000000000', pg_temp.inv('a1', 'open', '2026-01-01'));
select public.import_invoice('20000000-0000-0000-0000-000000000000', pg_temp.inv('b1', 'open', '2026-01-01'));
insert into public.drafts (org_id, invoice_id, stage, subject, body, needs_human) select org_id, id, 'firm', 's', 'b', false from public.invoices;
insert into public.leads (org_id, company, domain, email) select id, name, 'x.example', 'x@x.example' from public.orgs;
insert into public.documents (org_id, title, body) select id, name, 'secret of ' || name from public.orgs;
insert into public.subscriptions (org_id, stripe_customer_id, status) select id, 'cus', 'active' from public.orgs;
insert into public.integration_tokens values ('10000000-0000-0000-0000-000000000000', 'quickbooks', 'r', 'secret');
do $$ begin
  assert (select count(*) = 1 from public.invoices where external_id = 'a1' and status = 'paid'), 'late events must not reopen a paid invoice';
end $$;

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
do $$ declare n int; q text; begin
  assert (select count(*) = 1 from public.orgs), 'sees only own org';
  assert (select count(*) = 1 from public.members), 'sees only own members';
  assert (select count(*) = 1 from public.customers), 'sees only own customers';
  assert (select array_agg(external_id) = '{a1}' from public.invoices), 'sees only own invoices';
  assert (select array_agg(company) = '{A}' from public.leads), 'sees only own leads';
  assert (select array_agg(title) = '{A}' from public.documents), 'sees only own documents';
  assert (select count(*) = 1 from public.subscriptions), 'sees only own subscription';
  insert into public.leads (org_id, company, domain, email) values ('10000000-0000-0000-0000-000000000000', 'New', 'n.example', 'n@n.example');
  update public.leads set status = 'dismissed'; get diagnostics n = row_count;
  assert n = 2, 'updates only own leads';
  update public.drafts set status = 'dismissed'; get diagnostics n = row_count;
  assert n = 1, 'updates only own drafts';
  foreach q in array array[
    'select * from public.integration_tokens',
    'update public.drafts set body = ''x''',
    'delete from public.drafts',
    'update public.leads set score = 100',
    'update public.subscriptions set status = ''active''',
    'insert into public.leads (org_id, company, domain, email) values (''20000000-0000-0000-0000-000000000000'', ''Z'', ''z.example'', ''z@z.example'')',
    'insert into public.documents (org_id, title, body) values (''20000000-0000-0000-0000-000000000000'', ''Z'', ''z'')',
    'insert into public.orgs (name) values (''Z'')',
    'insert into public.customers (org_id, source, external_id, name) values (''10000000-0000-0000-0000-000000000000'', ''manual'', ''z'', ''Z'')',
    'update public.invoices set status = ''paid''',
    'insert into public.members values (''20000000-0000-0000-0000-000000000000'', ''00000000-0000-0000-0000-00000000000a'')',
    'select public.import_invoice(''10000000-0000-0000-0000-000000000000'', ''{}'')'
  ] loop
    begin execute q; raise exception 'was allowed: %', q; exception when insufficient_privilege then null; end;
  end loop;
end $$;

-- Members add invoices by hand to their own company only, and can only mark those as paid.
do $$ declare v_id uuid; v_stripe uuid; begin
  v_id := public.add_invoice(' ABC Corp ', 'AP@abc.example', 'M-1', 80000, 'USD', '2026-01-01');
  assert (select org_id = '10000000-0000-0000-0000-000000000000' and status = 'open' and source = 'manual' and amount_due = 80000 from public.invoices where id = v_id), 'the invoice goes to the own company';
  assert (select c.name = 'ABC Corp' and c.email = 'ap@abc.example' from public.customers c join public.invoices i on i.customer_id = c.id where i.id = v_id), 'the customer is saved';
  perform public.add_invoice('ABC Corp', 'ap@abc.example', 'M-2', 100, 'USD', '2026-01-01');
  assert (select count(*) = 1 from public.customers where source = 'manual'), 'the same customer is reused';
  begin perform public.add_invoice('ABC Corp', 'ap@abc.example', 'm-1', 100, 'USD', '2026-01-01'); raise exception 'a repeated number was allowed'; exception when unique_violation then null; end;
  begin perform public.add_invoice('ABC Corp', 'ap@abc.example', 'M-3', 0, 'USD', '2026-01-01'); raise exception 'a zero amount was allowed'; exception when check_violation then null; end;
  begin perform public.add_invoice('ABC Corp', 'ap@abc.example', 'M-3', 100, 'USD', '2026-01-01', 'javascript:x'); raise exception 'a bad link was allowed'; exception when check_violation then null; end;
  assert public.mark_invoice_paid(v_id) and not public.mark_invoice_paid(v_id), 'paid once';
  v_stripe := public.add_invoice('ABC Corp', 'ap@abc.example', 'M-4', 100, 'USD', '2026-01-01');
  perform set_config('test.other', v_stripe::text, true);
  assert (select bool_and(not public.mark_invoice_paid(id)) from public.invoices where source = 'stripe'), 'imported invoices cannot be marked by hand';
end $$;

-- Reminder settings: only through the function, only for the own company, and only sensible days.
do $$ declare q text; begin
  assert (select count(*) = 0 from public.reminder_settings), 'nothing is on by default';
  perform public.save_reminder_settings(true, '{10,5,2}', 3);
  perform public.save_reminder_settings(true, '{14,7,1}', 1);
  assert (select count(*) = 1 and bool_and(auto_send and before_days = '{14,7,1}' and org_id = '10000000-0000-0000-0000-000000000000') from public.reminder_settings), 'saved once, for the own company';
  foreach q in array array['{7,14,1}', '{14,7}', '{14,7,0}', '{61,7,1}', '{14,7,null}'] loop
    begin perform public.save_reminder_settings(true, q::int[], 1); raise exception 'was allowed: %', q; exception when check_violation then null; end;
  end loop;
  begin update public.reminder_settings set auto_send = true; raise exception 'direct update was allowed'; exception when insufficient_privilege then null; end;
end $$;

-- A new user has nothing, creates one company, and cannot create a second or see anyone else's.
set local request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000c","role":"authenticated"}';
do $$ declare v_org uuid; begin
  assert (select count(*) = 0 from public.orgs), 'a new user sees no company';
  assert (select count(*) = 0 from public.reminder_settings), 'sees no other company''s settings';
  begin perform public.save_reminder_settings(true, '{14,7,1}', 1); raise exception 'saved settings without a company'; exception when insufficient_privilege then null; end;
  begin perform public.add_invoice('X', 'x@x.example', 'X-1', 100, 'USD', '2026-01-01'); raise exception 'added an invoice without a company'; exception when insufficient_privilege then null; end;
  assert not public.mark_invoice_paid(current_setting('test.other')::uuid), 'cannot mark another company''s invoice';
  begin perform public.create_company('   '); raise exception 'a blank company name was allowed'; exception when check_violation then null; end;
  v_org := public.create_company(' C ');
  assert (select public.create_company('Second') = v_org), 'a second call returns the same company';
  assert (select array_agg(name) = '{C}' from public.orgs), 'sees only the new company';
  assert (select count(*) = 1 from public.members), 'sees only own membership';
  assert (select count(*) = 4 from public.policies), 'starts with the standard policies';
  assert (select count(*) = 0 from public.invoices), 'sees no other invoices';
end $$;

set local role anon;
do $$ begin
  begin perform public.add_invoice('X', 'x@x.example', 'X-1', 100, 'USD', '2026-01-01'); raise exception 'anon could add an invoice'; exception when insufficient_privilege then null; end;
  begin perform public.save_reminder_settings(true, '{14,7,1}', 1); raise exception 'anon could save settings'; exception when insufficient_privilege then null; end;
  begin perform public.mark_invoice_paid(gen_random_uuid()); raise exception 'anon could mark an invoice'; exception when insufficient_privilege then null; end;
  begin perform public.create_company('X'); raise exception 'anon could create a company'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.invoices; raise exception 'anon could read invoices'; exception when insufficient_privilege then null; end;
end $$;
rollback;
\echo RLS tests passed
