// Turns something that happened in the group into push notifications.
// The database reports each change (see supabase/notifications.sql); this decides who hears about it.

/** all: everything. mine: new snaps and anything about me. off: nothing (join requests still reach owners on "mine"). */
export type Level = "all" | "mine" | "off";
export type Person = { user_id: string; display_name: string; role: string; status: string; notify: Level };
type Rec = Record<string, unknown>;
export type Activity = { table: string; op: "INSERT" | "UPDATE"; actor: string | null; record: Rec; old: Rec | null };
export type Push = { to: string[]; title: string; body: string; tag: string };

const short = (s: unknown, n = 120) => {
  const t = String(s ?? "").trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

/**
 * @param snapOwner who posted the snap, for replies and reactions
 */
export function pushesFor(a: Activity, people: Person[], snapOwner?: string): Push[] {
  const r = a.record;
  const actor = a.actor ?? (r.user_id as string | undefined) ?? null;
  const name = (id: unknown) => people.find((p) => p.user_id === id)?.display_name ?? "Someone";
  const who = name(actor);
  const active = people.filter((p) => p.status === "approved" && p.user_id !== actor);
  const ids = (list: Person[]) => list.map((p) => p.user_id);
  const everyone = ids(active.filter((p) => p.notify === "all"));
  const caring = ids(active.filter((p) => p.notify !== "off"));
  const only = (id: unknown) => ids(active.filter((p) => p.user_id === id && p.notify !== "off"));
  const out: Push[] = [];
  const add = (to: string[], title: string, body: string, tag: string) => { if (to.length) out.push({ to, title, body, tag }); };

  switch (a.table) {
    case "snaps":
      add(caring, r.throwback ? `${who} added a throwback 📼` : `${who} sent a snap 📸`,
        short(r.caption) || "Tap to see it.", `snap-${r.id}`);
      break;

    case "replies": {
      const mine = snapOwner && snapOwner !== actor;
      if (mine) add(only(snapOwner), `${who} replied to your snap 💬`, short(r.body), `replies-${r.snap_id}`);
      const whose = snapOwner === actor ? "their" : `${name(snapOwner)}’s`;
      add(everyone.filter((id) => id !== snapOwner), `${who} on ${whose} snap 💬`, short(r.body), `replies-${r.snap_id}`);
      break;
    }

    case "reactions": {
      const emoji = short(r.emoji, 8);
      if (snapOwner && snapOwner !== actor) add(only(snapOwner), `${who} reacted ${emoji} to your snap`, "Tap to see it.", `reactions-${r.snap_id}`);
      const whose = snapOwner === actor ? "their own" : `${name(snapOwner)}’s`;
      add(everyone.filter((id) => id !== snapOwner), `${who} reacted ${emoji} to ${whose} snap`, "Tap to see it.", `reactions-${r.snap_id}`);
      break;
    }

    case "members": {
      const person = String(r.display_name ?? "Someone");
      if (r.status === "pending") {
        const owners = people.filter((p) => p.role === "owner" && p.status === "approved" && p.notify !== "off");
        add(ids(owners), "Someone wants in 👀", `${person} asked to join. Open the Group tab to let them in.`, `join-${r.user_id}`);
      } else if (r.status === "approved" && a.old?.status !== "approved") {
        const joined = people.find((p) => p.user_id === r.user_id);
        if (joined?.notify !== "off") add([String(r.user_id)], "You’re in! 🎉", "Welcome to the group. Send your first snap.", "welcome");
        add(everyone.filter((id) => id !== r.user_id), `${person} joined 👋`, "Say hi when they post their first snap.", `joined-${r.user_id}`);
      }
      break;
    }

    case "bucket_items":
      if (a.op === "INSERT") add(everyone, "New on the bucket list 📝", `${who}: ${short(r.title)}`, `bucket-${r.id}`);
      else if (r.done_at && !a.old?.done_at) add(everyone, "Ticked off the bucket list ✅", short(r.title), `bucket-${r.id}`);
      break;

    case "milestones":
      add(everyone, `${who} added a milestone 📅`, short(r.title), `milestone-${r.id}`);
      break;

    case "capsules":
      if (r.recipient_id !== actor) {
        add(only(r.recipient_id), `${who} sealed a time capsule for you 💌`, "It opens on your graduation day. No peeking.", `capsule-${r.id}`);
      }
      break;
  }
  return out;
}
