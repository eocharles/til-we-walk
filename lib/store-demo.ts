import { addDays, localTime } from "./dates";
import type { Core, Snap, Store } from "./types";

const TZ = "America/Halifax";
const ME = "you";

/** Made-up scenes so the demo has something to look at. Nothing here is a real person. */
export function scene(i: number) {
  const skies = [["#1d2b64", "#f8846b"], ["#274690", "#ffc27a"], ["#0f3443", "#34b89c"], ["#42275a", "#e58a9a"],
    ["#1f4e79", "#a7d8f0"], ["#5b2333", "#f7a35c"]];
  const [a, b] = skies[i % skies.length];
  const x = 90 + ((i * 137) % 420), y = 250 + ((i * 53) % 160);
  const snow = i % 3 === 0 ? Array.from({ length: 40 }, (_, n) =>
    `<circle cx="${(n * 97 + i * 31) % 600}" cy="${(n * 61) % 700}" r="${2 + (n % 3)}" fill="#fff" opacity=".7"/>`).join("") : "";
  const trees = i % 2 ? Array.from({ length: 7 }, (_, n) =>
    `<path d="M${n * 95 + 20} 620l28-${90 + ((n * 37) % 70)} 28 ${90 + ((n * 37) % 70)}z" fill="#0d1a26"/>`).join("") : "";
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 750" width="600" height="750"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="${a}"/><stop offset=".8" stop-color="${b}"/></linearGradient></defs><rect width="600" height="750" fill="url(#s)"/><circle cx="${x}" cy="${y}" r="58" fill="#fff3d0"/><path d="M0 560Q150 ${450 + (i % 4) * 20} 320 560T600 530V750H0z" fill="${a}" opacity=".75"/><path d="M0 640Q200 560 380 640T600 610V750H0z" fill="#0d1a26"/>${trees}${snow}</svg>`)}`;
}

export function demoStore(todayOverride?: string): Store {
  const started = Date.now();
  // With ?today=2027-05-14 the demo pretends it is 10am that day.
  const base = todayOverride ? Date.parse(`${todayOverride}T13:00:00Z`) : started;
  const now = () => new Date(base + Date.now() - started);
  const today = localTime(TZ, now()).day;
  const id = () => crypto.randomUUID();
  const files = new Map<string, string>();

  const core: Core = {
    group: { id: "demo", name: "The Last Semester", timezone: TZ, max_members: 15, invites_open: true },
    ceremonies: [
      { id: "c1", label: "Vet Med and Nursing", day: "2027-05-11" },
      { id: "c2", label: "Business and Engineering", day: "2027-05-12" },
      { id: "c3", label: "Arts, Education and Graduate Studies", day: "2027-05-13" },
      { id: "c4", label: "Science", day: "2027-05-14" },
    ],
    members: ([["you", "You", "Computer Science", "c4"], ["m1", "Maya", "Nursing", "c1"], ["m2", "Theo", "Engineering", "c2"],
      ["m3", "Ife", "Business", "c2"], ["m4", "Sam", "English", "c3"], ["m5", "Priya", "Biology", "c4"],
      ["m6", "Jonah", "Vet Med", "c1"], ["m7", "Lena", "Education", "c3"]] as const).map(([user_id, display_name, department, ceremony_id], i) => ({
      user_id, display_name, department, ceremony_id, timezone: TZ,
      role: i === 0 ? "owner" : "member", status: i === 7 ? "pending" : "approved", notify: "all",
    })),
    bucket: [
      { id: "b1", user_id: "m1", title: "Sunrise at the beach, everyone there", done_snap_id: null, done_at: null },
      { id: "b2", user_id: "m2", title: "One last all-nighter in the library", done_snap_id: null, done_at: null },
      { id: "b3", user_id: "you", title: "Recreate our first-year photo", done_snap_id: null, done_at: null },
      { id: "b4", user_id: "m4", title: "Skate on the pond", done_snap_id: "s4", done_at: now().toISOString() },
    ],
    milestones: [
      { id: "x1", user_id: "m3", title: "Last class ever", day: "2027-04-09" },
      { id: "x2", user_id: "m5", title: "Last exam", day: "2027-04-22" },
    ],
    capsules: [
      { id: "k1", user_id: "m5", recipient_id: ME, opens_on: "2027-05-14", is_open: today >= "2027-05-14",
        body: "If you're reading this, we made it. Thank you for every late night.", media_kind: null, media_key: null },
      { id: "k2", user_id: ME, recipient_id: ME, opens_on: "2027-05-14", is_open: today >= "2027-05-14",
        body: "Dear me: I hope you celebrated properly.", media_kind: null, media_key: null },
    ],
    inviteToken: "demo",
  };

  const lines = ["first snow and nobody owns a shovel", "library, again", "coffee number four", "pond is finally frozen", "walked home the long way",
    "the sky was doing this", "last lab report of the term", "soup night", "we found the good table", "early bus, worth it"];
  const people = ["m1", "m3", "m5", "m4", "m2", "you", "m6"];
  const snaps: Snap[] = Array.from({ length: 34 }, (_, i) => {
    const old = i >= 30;
    const key = `s${i + 1}`;
    files.set(key, scene(i));
    const day = old ? `2023-0${9 - (i % 2)}-1${i % 9}` : addDays(today, -Math.floor(i / 3));
    return {
      id: key, user_id: people[old ? i % 7 : (i + (i > 3 ? 1 : 0)) % 7], kind: "photo", media_key: key, thumb_key: key,
      caption: old ? "first year, look at us" : lines[i % lines.length], throwback: old, taken_on: day,
      created_at: new Date(Math.min(Date.parse(`${day}T15:00:00Z`), now().getTime()) - (i + 1) * 60_000).toISOString(),
      reactions: ["m1", "m2", "m3", "m4"].slice(0, (i * 3) % 5).map((user_id, n) => ({ user_id, emoji: ["❤️", "😂", "🥹", "🔥"][(i + n) % 4] })),
      replies: i % 4 === 0 ? [
        { id: `r${i}a`, user_id: "m2", body: "wait, where was I for this", created_at: now().toISOString() },
        { id: `r${i}b`, user_id: "m5", body: "asleep. as usual.", created_at: now().toISOString() }] : [],
    };
  });
  const find = (sid: string) => snaps.find((s) => s.id === sid)!;
  const drop = <T,>(list: T[], match: (t: T) => boolean) => { const i = list.findIndex(match); if (i >= 0) list.splice(i, 1); };

  return {
    demo: true, userId: ME, now,
    loadCore: async () => structuredClone(core),
    listSnaps: async ({ offset = 0, limit = 60, from, to }) => structuredClone(snaps
      .filter((s) => (!from || s.taken_on >= from) && (!to || s.taken_on <= to))
      .sort((a, b) => b.taken_on.localeCompare(a.taken_on) || b.created_at.localeCompare(a.created_at))
      .slice(offset, offset + limit)),
    async addSnap(p, { caption, throwback }) {
      const key = id(), thumb = id();
      files.set(key, URL.createObjectURL(p.media));
      files.set(thumb, URL.createObjectURL(p.thumb));
      snaps.push({ id: key, user_id: ME, kind: p.kind, media_key: key, thumb_key: thumb, caption, throwback,
        taken_on: throwback ? p.takenOn : today, created_at: now().toISOString(), reactions: [], replies: [] });
      return key;
    },
    deleteSnap: async (sid) => drop(snaps, (s) => s.id === sid),
    async react(sid, emoji) {
      const s = find(sid);
      s.reactions = s.reactions.filter((r) => r.user_id !== ME);
      if (emoji) s.reactions.push({ user_id: ME, emoji });
    },
    reply: async (sid, body) => void find(sid).replies.push({ id: id(), user_id: ME, body, created_at: now().toISOString() }),
    deleteReply: async (rid) => snaps.forEach((s) => drop(s.replies, (r) => r.id === rid)),
    addBucket: async (title) => void core.bucket.push({ id: id(), user_id: ME, title, done_snap_id: null, done_at: null }),
    finishBucket: async (bid, done_snap_id, done) =>
      void Object.assign(core.bucket.find((b) => b.id === bid)!, { done_snap_id, done_at: done ? now().toISOString() : null }),
    deleteBucket: async (bid) => drop(core.bucket, (b) => b.id === bid),
    addMilestone: async (title, day) => void core.milestones.push({ id: id(), user_id: ME, title, day }),
    deleteMilestone: async (mid) => drop(core.milestones, (m) => m.id === mid),
    async addCapsule(recipient_id, body, p) {
      const key = p ? id() : null;
      if (p && key) files.set(key, URL.createObjectURL(p.media));
      const day = core.ceremonies.find((c) => c.id === core.members.find((m) => m.user_id === recipient_id)!.ceremony_id)!.day;
      core.capsules.unshift({ id: id(), user_id: ME, recipient_id, opens_on: day, is_open: today >= day, body, media_kind: p?.kind ?? null, media_key: key });
    },
    deleteCapsule: async (cid) => drop(core.capsules, (c) => c.id === cid),
    updateMe: async (v) => void Object.assign(core.members[0], v),
    updateCeremony: async (cid, day) => void (core.ceremonies.find((c) => c.id === cid)!.day = day),
    setMemberStatus: async (uid, status) => void (core.members.find((m) => m.user_id === uid)!.status = status),
    setInvitesOpen: async (open) => void (core.group.invites_open = open),
    resetInvite: async () => {},
    mediaUrl: async (key) => files.get(key) ?? "",
    savePush: async () => {},
    resetLink: async () => `${location.origin}/reset#demo-only`,
    signOut: async () => {},
  };
}
