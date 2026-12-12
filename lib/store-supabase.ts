import type { SupabaseClient } from "@supabase/supabase-js";
import type { Core, Prepared, Snap, Store } from "./types";

const SNAP_FIELDS =
  "id, user_id, kind, media_key, thumb_key, caption, throwback, taken_on, created_at, " +
  "reactions(user_id, emoji), replies(id, user_id, body, created_at)";

/** Unwraps a Supabase result, turning errors into exceptions the screens can show. */
async function ok<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? "Something went wrong. Try again.");
  return json;
}

export function supabaseStore(db: SupabaseClient, userId: string, groupId: string): Store {
  // Links last two hours; refresh them a little early.
  const urls = new Map<string, { url: string; at: number }>();
  const queue: { key: string; resolve: (u: string) => void; reject: (e: unknown) => void }[] = [];

  async function flush() {
    const batch = queue.splice(0, 60);
    if (queue.length) setTimeout(flush);
    try {
      const { urls: got } = await post<{ urls: Record<string, string> }>("/api/media/sign", {
        keys: [...new Set(batch.map((b) => b.key))],
      });
      for (const b of batch) {
        if (!got[b.key]) { b.reject(new Error("Not available.")); continue; }
        urls.set(b.key, { url: got[b.key], at: Date.now() });
        b.resolve(got[b.key]);
      }
    } catch (e) {
      batch.forEach((b) => b.reject(e));
    }
  }

  async function upload(blobs: Blob[]) {
    const type = (b: Blob) => b.type.split(";")[0];
    const { uploads } = await post<{ uploads: { key: string; url: string }[] }>("/api/media/upload", {
      files: blobs.map((b) => ({ type: type(b), size: b.size })),
    });
    await Promise.all(uploads.map(async (u, i) => {
      const res = await fetch(u.url, { method: "PUT", headers: { "Content-Type": type(blobs[i]) }, body: blobs[i] });
      if (!res.ok) throw new Error("The upload didn't finish. Try again.");
    }));
    return uploads.map((u) => u.key);
  }

  return {
    demo: false,
    userId,
    now: () => new Date(),
    async loadCore(): Promise<Core> {
      const [group, members, ceremonies, bucket, milestones, capsules, invites] = await Promise.all([
        ok(db.from("groups").select("id, name, timezone, max_members, invites_open").eq("id", groupId).single()),
        ok(db.from("members").select("user_id, display_name, department, ceremony_id, timezone, role, status, notify").eq("group_id", groupId).order("joined_at")),
        ok(db.from("ceremonies").select("id, label, day").eq("group_id", groupId).order("day")),
        ok(db.from("bucket_items").select("id, user_id, title, done_snap_id, done_at").eq("group_id", groupId).order("created_at")),
        ok(db.from("milestones").select("id, user_id, title, day").eq("group_id", groupId).order("day")),
        ok(db.rpc("list_capsules", { p_group: groupId })),
        ok(db.from("group_invites").select("token").eq("group_id", groupId)),
      ]);
      return { group, members, ceremonies, bucket, milestones, capsules, inviteToken: invites[0]?.token ?? null } as Core;
    },
    async listSnaps({ offset = 0, limit = 60, from, to }) {
      let q = db.from("snaps").select(SNAP_FIELDS).eq("group_id", groupId);
      if (from) q = q.gte("taken_on", from);
      if (to) q = q.lte("taken_on", to);
      const rows = await ok(q.order("taken_on", { ascending: false }).order("created_at", { ascending: false })
        .order("id").order("created_at", { referencedTable: "replies" }).range(offset, offset + limit - 1));
      return rows as unknown as Snap[];
    },
    async addSnap(p: Prepared, { caption, throwback }) {
      const [media_key, thumb_key] = await upload([p.media, p.thumb]);
      const row = await ok(db.from("snaps").insert({
        group_id: groupId, kind: p.kind, media_key, thumb_key, bytes: p.media.size + p.thumb.size,
        caption, throwback, ...(throwback && { taken_on: p.takenOn }),
      }).select("id").single());
      return row.id as string;
    },
    deleteSnap: async (id) => void (await post("/api/delete", { kind: "snap", id })),
    async react(snap_id, emoji) {
      if (emoji) await ok(db.from("reactions").upsert({ snap_id, user_id: userId, emoji }));
      else await ok(db.from("reactions").delete().eq("snap_id", snap_id).eq("user_id", userId));
    },
    reply: async (snap_id, body) => void (await ok(db.from("replies").insert({ snap_id, body }))),
    deleteReply: async (id) => void (await ok(db.from("replies").delete().eq("id", id))),
    addBucket: async (title) => void (await ok(db.from("bucket_items").insert({ group_id: groupId, title }))),
    finishBucket: async (id, snapId, done) => void (await ok(db.from("bucket_items")
      .update({ done_snap_id: snapId, done_at: done ? new Date().toISOString() : null }).eq("id", id))),
    deleteBucket: async (id) => void (await ok(db.from("bucket_items").delete().eq("id", id))),
    addMilestone: async (title, day) => void (await ok(db.from("milestones").insert({ group_id: groupId, title, day }))),
    deleteMilestone: async (id) => void (await ok(db.from("milestones").delete().eq("id", id))),
    async addCapsule(recipient_id, body, p) {
      const media_key = p ? (await upload([p.media]))[0] : null;
      await ok(db.from("capsules").insert({
        group_id: groupId, recipient_id, body, media_key, media_kind: p?.kind ?? null, bytes: p?.media.size ?? 0,
      }));
    },
    deleteCapsule: async (id) => void (await post("/api/delete", { kind: "capsule", id })),
    updateMe: async (v) => void (await ok(db.from("members").update(v).eq("group_id", groupId).eq("user_id", userId))),
    updateCeremony: async (id, day) => void (await ok(db.from("ceremonies").update({ day }).eq("id", id))),
    setMemberStatus: async (p_user, p_status) =>
      void (await ok(db.rpc("set_member_status", { p_group: groupId, p_user, p_status }))),
    setInvitesOpen: async (invites_open) => void (await ok(db.from("groups").update({ invites_open }).eq("id", groupId))),
    resetInvite: async () => void (await ok(db.rpc("reset_invite", { p_group: groupId }))),
    mediaUrl(key, fresh) {
      const hit = urls.get(key);
      if (hit && !fresh && Date.now() - hit.at < 100 * 60_000) return Promise.resolve(hit.url);
      return new Promise((resolve, reject) => {
        if (!queue.length) setTimeout(flush, 15);
        queue.push({ key, resolve, reject });
      });
    },
    savePush: async (s) => void (await ok(db.rpc("save_push", {
      p_endpoint: s.endpoint, p_p256dh: s.keys?.p256dh, p_auth: s.keys?.auth,
    }))),
    async resetLink(userId) {
      const res = await fetch("/api/reset-link", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ userId }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.url) throw new Error(body.error ?? "Couldn’t make a link. Check your connection.");
      return body.url as string;
    },
    async signOut() {
      // This phone should stop getting this person's reminders.
      const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
      const sub = await reg?.pushManager?.getSubscription().catch(() => null);
      if (sub) {
        await db.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        await sub.unsubscribe().catch(() => false);
      }
      await db.auth.signOut({ scope: "local" });
    },
  };
}
