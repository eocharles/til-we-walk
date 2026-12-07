import { createHash, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { addDays, localTime, weekStart } from "@/lib/dates";
import { dueNotices } from "@/lib/reminders";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** Supabase calls this every 30 minutes (see supabase/reminders.sql). */
export async function POST(request: Request) {
  const env = process.env;
  const secret = env.CRON_SECRET;
  if (!secret || !timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`))) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
    return Response.json({ error: "Notifications are not set up." }, { status: 503 });
  }
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const now = new Date();
  const { data: group, error: groupError } = await db.from("groups").select("id, timezone").maybeSingle();
  if (groupError) return fail(groupError.message);
  if (!group) return Response.json({ sent: 0 });

  const monday = weekStart(localTime(group.timezone, now).day);
  const [members, ceremonies, recent, week] = await Promise.all([
    db.from("members").select("user_id, timezone, ceremony_id").eq("group_id", group.id).eq("status", "approved"),
    db.from("ceremonies").select("id, day").eq("group_id", group.id),
    // A day is at most 24 hours old in anyone's timezone (25 when the clocks change).
    db.from("snaps").select("user_id, created_at").eq("throwback", false)
      .gte("created_at", new Date(now.getTime() - 26 * 3_600_000).toISOString()),
    db.from("snaps").select("id").eq("throwback", false).gte("taken_on", monday).lte("taken_on", addDays(monday, 6)).limit(1),
  ]);
  const error = members.error ?? ceremonies.error ?? recent.error ?? week.error;
  if (error) return fail(error.message);

  const notices = dueNotices(
    members.data!.map((m) => ({
      user_id: m.user_id, timezone: m.timezone,
      ceremonyDay: ceremonies.data!.find((c) => c.id === m.ceremony_id)!.day,
      snapTimes: recent.data!.filter((s) => s.user_id === m.user_id).map((s) => s.created_at),
    })),
    group.timezone, week.data!.length > 0, now);

  let sent = 0;
  await Promise.all(notices.map(async (n) => {
    const { data: subs } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", n.user_id);
    if (!subs?.length) return;
    // The primary key makes a repeat insert fail, so nobody is told twice.
    const { error: already } = await db.from("notification_log").insert({ user_id: n.user_id, kind: n.kind, day: n.day });
    if (already) return;
    await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: n.title, body: n.body, tag: n.kind }),
          { TTL: 3 * 3600, timeout: 8000 });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
        else console.error("Push failed:", status);
      }
    }));
  }));
  return Response.json({ sent });
}

function fail(message: string) {
  console.error("Reminder check failed:", message);
  return Response.json({ error: "Reminder check failed." }, { status: 503 });
}
