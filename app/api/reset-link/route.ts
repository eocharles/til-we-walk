import { createClient as adminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

/**
 * The owner makes a one-time password reset link for someone in the group, and sends it to them
 * however they like. No email service is needed: nothing is emailed.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const target = typeof body?.userId === "string" ? body.userId : "";
  if (!target || target === user.id) return Response.json({ error: "Bad request." }, { status: 400 });

  // Checked with the owner's own permissions: they must own the group, and the person must be in it.
  const { data: rows } = await supabase.from("members").select("group_id, user_id, role, status").in("user_id", [user.id, target]);
  const me = rows?.find((r) => r.user_id === user.id);
  const them = rows?.find((r) => r.user_id === target);
  if (me?.role !== "owner" || me.status !== "approved") return Response.json({ error: "Only the owner can do that." }, { status: 403 });
  if (!them || them.group_id !== me.group_id || them.status === "removed") {
    return Response.json({ error: "That person isn’t in the group." }, { status: 404 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: "The server isn’t set up for this." }, { status: 503 });
  const admin = adminClient(url, key, { auth: { persistSession: false } });
  const { data: found, error: findError } = await admin.auth.admin.getUserById(target);
  if (findError || !found.user.email) return Response.json({ error: "Couldn’t find their account." }, { status: 404 });
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email: found.user.email });
  if (error || !data.properties.hashed_token) {
    console.error("Reset link failed:", error?.message);
    return Response.json({ error: "Couldn’t make a link. Try again in a minute." }, { status: 503 });
  }
  // After the #, so the code never reaches any server's logs when the link is opened.
  return Response.json({ url: `${new URL(request.url).origin}/reset#${data.properties.hashed_token}` });
}
