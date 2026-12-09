// Server-only helpers shared by the reminder check and the activity notifications.
import { createHash, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as webpush from "web-push";

const hash = (s: string) => createHash("sha256").update(s).digest();

/** True when the request carries the shared CRON_SECRET (only Supabase knows it). */
export function fromSupabase(request: Request) {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`));
}

/** A database client with full access, or null when the keys are missing. */
export function serverSetup(): SupabaseClient | null {
  const env = process.env;
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) return null;
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}

export type Message = { title: string; body: string; tag: string };

/** Sends to every phone of these people. Returns how many were delivered. Forgets phones that have gone. */
export async function sendTo(db: SupabaseClient, userIds: string[], m: Message, ttlSeconds = 3 * 3600) {
  if (!userIds.length) return 0;
  const { data: subs } = await db.from("push_subscriptions").select("endpoint, p256dh, auth").in("user_id", userIds);
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(m), { TTL: ttlSeconds, timeout: 8000 });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      else console.error("Push failed:", status);
    }
  }));
  return sent;
}
