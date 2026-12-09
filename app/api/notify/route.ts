import { type Activity, type Person, pushesFor } from "@/lib/activity";
import { fromSupabase, sendTo, serverSetup } from "@/lib/push-server";

const TABLES = new Set(["snaps", "replies", "reactions", "members", "bucket_items", "milestones", "capsules"]);

/** The database calls this whenever something happens in the group (see supabase/notifications.sql). */
export async function POST(request: Request) {
  if (!fromSupabase(request)) return Response.json({ error: "Not allowed." }, { status: 401 });
  const db = serverSetup();
  if (!db) return Response.json({ error: "Notifications are not set up." }, { status: 503 });

  const a = (await request.json().catch(() => null)) as Activity | null;
  if (!a || !TABLES.has(a.table) || !a.record) return Response.json({ error: "Unknown activity." }, { status: 400 });

  const { data: people, error } = await db.from("members").select("user_id, display_name, role, status, notify");
  if (error) {
    console.error("Notify failed:", error.message);
    return Response.json({ error: "Could not load the group." }, { status: 503 });
  }
  let snapOwner: string | undefined;
  if (a.table === "replies" || a.table === "reactions") {
    const { data } = await db.from("snaps").select("user_id").eq("id", String(a.record.snap_id)).maybeSingle();
    snapOwner = data?.user_id;
  }

  let sent = 0;
  for (const p of pushesFor(a, people as Person[], snapOwner)) {
    sent += await sendTo(db, p.to, { title: p.title, body: p.body, tag: p.tag }, 24 * 3600);
  }
  return Response.json({ sent });
}
