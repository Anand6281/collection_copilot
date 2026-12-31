-- Automatic reminders: three before the due date, then one final reminder after it. Off until a member turns them on.
create table public.reminder_settings (
  org_id uuid primary key references public.orgs on delete cascade,
  auto_send boolean not null default false,
  before_days int[] not null default '{14,7,1}',
  after_days int not null default 1 check (after_days between 1 and 60),
  updated_at timestamptz not null default now(),
  check (array_length(before_days, 1) = 3 and array_position(before_days, null) is null
    and before_days[1] <= 60 and before_days[1] > before_days[2] and before_days[2] > before_days[3] and before_days[3] >= 1)
);
alter table public.reminder_settings enable row level security;
create policy "members read" on public.reminder_settings for select to authenticated using (org_id in (select private.my_orgs()));
revoke all on public.reminder_settings from anon, authenticated;
grant select on public.reminder_settings to authenticated;
grant all on public.reminder_settings to service_role;

create function public.save_reminder_settings(p_auto boolean, p_before int[], p_after int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select org_id into v_org from public.members where user_id = (select auth.uid()) limit 1;
  if v_org is null then raise exception 'You do not belong to a company' using errcode = 'insufficient_privilege'; end if;
  insert into public.reminder_settings (org_id, auto_send, before_days, after_days) values (v_org, p_auto, p_before, p_after)
  on conflict (org_id) do update set auto_send = excluded.auto_send, before_days = excluded.before_days, after_days = excluded.after_days, updated_at = now();
end $$;
revoke all on function public.save_reminder_settings(boolean, int[], int) from public, anon;
grant execute on function public.save_reminder_settings(boolean, int[], int) to authenticated;

-- One draft per invoice and stage still holds, so no reminder can go out twice.
alter table public.drafts drop constraint drafts_stage_check;
alter table public.drafts add constraint drafts_stage_check check (stage in ('upcoming_1', 'upcoming_2', 'upcoming_3', 'friendly', 'firm', 'final'));
