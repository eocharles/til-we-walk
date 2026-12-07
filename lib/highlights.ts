import type { Snap } from "./types.ts";

const score = (s: Snap) => s.reactions.length * 2 + s.replies.length;

/** The best moments: one from everyone who posted, then the most loved, in the order they happened. */
export function pickHighlights(snaps: Snap[], max: number): Snap[] {
  const ranked = [...snaps].sort((a, b) => score(b) - score(a) || b.created_at.localeCompare(a.created_at));
  const seen = new Set<string>();
  const firsts = ranked.filter((s) => !seen.has(s.user_id) && seen.add(s.user_id));
  const rest = ranked.filter((s) => !firsts.includes(s));
  return [...firsts, ...rest]
    .slice(0, Math.max(max, firsts.length))
    .sort((a, b) => a.taken_on.localeCompare(b.taken_on) || a.created_at.localeCompare(b.created_at));
}
