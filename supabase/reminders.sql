-- Run this AFTER the app is live on Vercel.
-- Replace the two CHANGE_ME values first. CRON_SECRET must match the one in Vercel.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('https://CHANGE_ME.vercel.app/api/cron', 'tilwewalk_cron_url');
select vault.create_secret('CHANGE_ME', 'tilwewalk_cron_secret');

-- Every 30 minutes, so 8:30pm is caught in every timezone, half-hour ones included.
select cron.schedule('tilwewalk-reminders', '0,30 * * * *', $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'tilwewalk_cron_url'),
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name = 'tilwewalk_cron_secret')),
    timeout_milliseconds := 20000);
$$);
