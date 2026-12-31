-- Lets a signed-in user with no company create one. Users still cannot write to orgs or members directly.
create function public.create_company(p_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_user uuid := (select auth.uid()); v_org uuid; v_name text := trim(p_name);
begin
  if v_user is null then raise exception 'Sign in first' using errcode = 'insufficient_privilege'; end if;
  if v_name is null or length(v_name) not between 1 and 120 then raise exception 'Company name must be 1 to 120 characters' using errcode = 'check_violation'; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0)); -- a double click must not create two companies
  select org_id into v_org from public.members where user_id = v_user limit 1;
  if v_org is not null then return v_org; end if;

  insert into public.orgs (name) values (v_name) returning id into v_org;
  insert into public.members (org_id, user_id) values (v_org, v_user);
  insert into public.policies (org_id, title, body) values
    (v_org, 'Friendly reminders', 'First reminders assume the invoice was missed. Include the invoice number, amount and payment link.'),
    (v_org, 'Firm reminders', 'Firm reminders state how late the invoice is and ask for a payment date.'),
    (v_org, 'Disputes', 'If a customer disputes an invoice, a person must handle it. Flag it for a human.'),
    (v_org, 'Final reminders', 'Final reminders stay polite. Never mention legal action, collections agencies or late fees.');
  return v_org;
end $$;
revoke all on function public.create_company(text) from public, anon;
grant execute on function public.create_company(text) to authenticated;
