import { createClient } from "@/lib/supabase/server";
import { signView } from "@/lib/s3";

/** Turns file keys into temporary links, only for files this person is allowed to see. */
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const keys: string[] = Array.isArray(body?.keys)
    ? body.keys.filter((k: unknown) => typeof k === "string" && /^[\w-]+\/[\w-]+\/[\w-]+\.\w+$/.test(k)).slice(0, 60) : [];
  if (!keys.length) return Response.json({ urls: {} });

  // These reads run as the signed-in person, so the database decides what is visible.
  const [media, thumbs] = await Promise.all([
    supabase.from("snaps").select("media_key").in("media_key", keys),
    supabase.from("snaps").select("thumb_key").in("thumb_key", keys),
  ]);
  const allowed = new Set<string>([
    ...(media.data ?? []).map((r) => r.media_key as string),
    ...(thumbs.data ?? []).map((r) => r.thumb_key as string),
  ]);
  if (keys.some((k) => !allowed.has(k))) {
    const { data } = await supabase.rpc("list_capsules", { p_group: keys.find((k) => !allowed.has(k))!.split("/")[0] });
    for (const c of data ?? []) if (c.media_key) allowed.add(c.media_key);
  }

  try {
    const entries = await Promise.all(keys.filter((k) => allowed.has(k)).map(async (k) => [k, await signView(k)]));
    return Response.json({ urls: Object.fromEntries(entries) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Photo storage is not set up yet." }, { status: 503 });
  }
}
