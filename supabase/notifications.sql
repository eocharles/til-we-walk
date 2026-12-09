-- Live notifications: snaps, replies, reactions, join requests, bucket list, milestones, capsules.
-- Run this once in the SQL Editor, AFTER reminders.sql (it reuses the address and secret saved there).
-- Safe to run again.

-- Each person picks how much they hear: 'all', 'mine' (new snaps and things about them) or 'off'.
alter table public.members add column if not exists notify text not null default 'all'
  check (notify in ('all', 'mine', 'off'));
grant update (notify) on public.members to authenticated;

-- Tells the app what just happened. It never blocks the change itself, even if the app is down.
create or replace function public.report_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  url text;
  secret text;
  rec jsonb := to_jsonb(new) - 'media_key' - 'thumb_key';
begin
  select decrypted_secret into url from vault.decrypted_secrets where name = 'tilwewalk_cron_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'tilwewalk_cron_secret';
  if url is null or secret is null then return null; end if;
  -- A capsule's letter stays sealed: only who sent it and who it is for leave the database.
  if tg_table_name = 'capsules' then rec := rec - 'body'; end if;
  perform net.http_post(
    url := replace(url, '/api/cron', '/api/notify'),
    body := jsonb_build_object('table', tg_table_name, 'op', tg_op, 'actor', auth.uid(), 'record', rec,
      'old', case when tg_op = 'UPDATE' then jsonb_build_object('status', to_jsonb(old)->'status', 'done_at', to_jsonb(old)->'done_at') end),
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    timeout_milliseconds := 10000);
  return null;
exception when others then
  return null;
end $$;
revoke all on function public.report_activity() from public, anon, authenticated;

drop trigger if exists report_snap on public.snaps;
create trigger report_snap after insert on public.snaps
  for each row execute function public.report_activity();

drop trigger if exists report_reply on public.replies;
create trigger report_reply after insert on public.replies
  for each row execute function public.report_activity();

drop trigger if exists report_reaction on public.reactions;
create trigger report_reaction after insert on public.reactions
  for each row execute function public.report_activity();

drop trigger if exists report_join on public.members;
create trigger report_join after insert on public.members
  for each row when (new.status = 'pending') execute function public.report_activity();

drop trigger if exists report_member on public.members;
create trigger report_member after update of status on public.members
  for each row when (old.status is distinct from new.status and new.status in ('pending', 'approved'))
  execute function public.report_activity();

drop trigger if exists report_bucket on public.bucket_items;
create trigger report_bucket after insert on public.bucket_items
  for each row execute function public.report_activity();

drop trigger if exists report_bucket_done on public.bucket_items;
create trigger report_bucket_done after update of done_at on public.bucket_items
  for each row when (old.done_at is null and new.done_at is not null) execute function public.report_activity();

drop trigger if exists report_milestone on public.milestones;
create trigger report_milestone after insert on public.milestones
  for each row execute function public.report_activity();

drop trigger if exists report_capsule on public.capsules;
create trigger report_capsule after insert on public.capsules
  for each row execute function public.report_activity();
