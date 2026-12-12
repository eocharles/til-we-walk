# Til We Walk

A private graduation countdown for one friend group. Photos, short videos, replies, an archive,
weekly recaps, time capsules, a bucket list, and a finale on the day.

Try it without any accounts: `npm run dev`, then open http://localhost:3000/demo
(add `?today=2027-05-14` to see graduation day).

## Setup (about 30 minutes)

### 1. Supabase (accounts and data)
1. Create a new project at supabase.com. The free plan allows 2 active projects.
2. SQL Editor: paste all of `supabase/schema.sql` and run it once.
3. Authentication > Sign In / Providers > Email: turn **Confirm email off**. Supabase's built-in email
   is too limited to reach your friends, and you approve every person by hand anyway.
4. Copy the project URL, the anon (publishable) key and the service role (secret) key.

### 2. Cloudflare R2 (photos and videos)
1. Cloudflare dashboard > R2 > create a bucket called `daybreak` (the name it was set up with). Keep it private.
   Cloudflare may ask for a card. The first 10 GB are free, and the app stops uploads at 9 GB.
2. Manage R2 API Tokens > create one with **Object Read & Write**, for this bucket only.
   Copy the access key, the secret key and the endpoint.
3. Bucket > Settings > CORS policy, with your real address in place of the first one:

```json
[{
  "AllowedOrigins": ["https://til-we-walk-virid.vercel.app", "http://localhost:3000"],
  "AllowedMethods": ["GET", "PUT"],
  "AllowedHeaders": ["content-type"],
  "MaxAgeSeconds": 3600
}]
```

### 3. Notification keys
Run `npx web-push generate-vapid-keys` and keep both keys.

### 4. Vercel (puts it online)
1. Push this folder to its own **private** GitHub repository and import it in Vercel.
2. Add every variable from `.env.example`. For `CRON_SECRET`, use any long random text.
3. Deploy. If you only learn the address now, set `VAPID_SUBJECT` to it, update the R2 CORS policy, and redeploy.

### 5. Reminders
Put your address and `CRON_SECRET` into `supabase/reminders.sql`, then run it in the SQL Editor.
Don't save the real secret in the file.

### 6. Claim the group
**Do this before sharing the address.** Open the app, create your account and your group.
The first person to do so is the owner. Then: Group > Share invite link.

## Good to know
- **iPhone:** reminders need iOS 16.4 or newer and the app added to the home screen from Safari.
- **Forgotten password:** the owner opens Group, taps the key next to that person and sends them the one-time link.
  It works once, within an hour, and needs no email service. (The owner can reset their own in the Supabase dashboard.)
- **Notifications:** run `supabase/notifications.sql` once for live notifications. Ideas for later are in `POSSIBLE-FEATURES.md`.
- **Ceremony dates:** Group > Change date, if the university publishes different ones.
- **Who can see what:** only approved members. As the Supabase owner, you can technically read everything, capsules included.
- **Backups:** Supabase's free plan has none. Download each month from the Archive tab.

## Checks
`npm test` runs the privacy rules against a real Postgres engine, plus the date and reminder logic.
