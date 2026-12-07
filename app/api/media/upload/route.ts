import { createClient } from "@/lib/supabase/server";
import { signUpload } from "@/lib/s3";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm",
};
const MAX_FILE = 40 * 1024 * 1024;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const { data: member } = await supabase.from("members").select("group_id")
    .eq("user_id", user.id).eq("status", "approved").maybeSingle();
  if (!member) return Response.json({ error: "Members only." }, { status: 403 });

  const body = await request.json().catch(() => null);
  const files: { type: string; size: number }[] = Array.isArray(body?.files) ? body.files : [];
  const valid = files.length >= 1 && files.length <= 2 && files.every(
    (f) => Object.hasOwn(EXT, f?.type) && Number.isInteger(f.size) && f.size > 0 && f.size <= MAX_FILE);
  if (!valid) return Response.json({ error: "That file type or size isn't supported (40 MB max)." }, { status: 400 });

  const { data: used, error } = await supabase.rpc("storage_used");
  if (error) return Response.json({ error: "Could not check storage. Try again." }, { status: 503 });
  const limit = Number(process.env.MAX_STORAGE_GB || 9) * 1e9;
  if (Number(used) + files.reduce((n, f) => n + f.size, 0) > limit) {
    return Response.json({ error: "The group's storage is full. Tell the owner." }, { status: 507 });
  }

  try {
    const uploads = await Promise.all(files.map(async (f) => {
      const key = `${member.group_id}/${user.id}/${crypto.randomUUID()}.${EXT[f.type]}`;
      return { key, url: await signUpload(key, f.type, f.size) };
    }));
    return Response.json({ uploads });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Photo storage is not set up yet." }, { status: 503 });
  }
}
