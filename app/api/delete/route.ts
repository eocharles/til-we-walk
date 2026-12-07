import { createClient } from "@/lib/supabase/server";
import { deleteFiles } from "@/lib/s3";

/** Deletes a snap or capsule for good: the database row and the stored files. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const body = await request.json().catch(() => null);
  if (typeof body?.id !== "string" || !["snap", "capsule"].includes(body?.kind)) {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }

  let keys: string[] = [];
  if (body.kind === "snap") {
    const { data, error } = await supabase.from("snaps").delete().eq("id", body.id).select("media_key, thumb_key");
    if (error || !data.length) return Response.json({ error: "You can't delete that." }, { status: 403 });
    keys = [data[0].media_key, data[0].thumb_key];
  } else {
    const { data, error } = await supabase.rpc("delete_capsule", { p_id: body.id });
    if (error) return Response.json({ error: "You can't delete that." }, { status: 403 });
    if (data) keys = [data];
  }
  // The row is gone either way; a leftover file is unreachable, so only log a failure.
  await deleteFiles(keys).catch((e) => console.error(e));
  return Response.json({ ok: true });
}
