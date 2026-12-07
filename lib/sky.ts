// Night, first light, dawn, sunrise. Every day moves the sky a little closer to morning.
const STOPS = [
  { at: 0, top: [10, 14, 42], mid: [39, 44, 100], low: [112, 74, 122] },
  { at: 0.45, top: [20, 28, 78], mid: [70, 66, 136], low: [222, 120, 116] },
  { at: 0.8, top: [30, 54, 116], mid: [112, 84, 140], low: [250, 158, 104] },
  { at: 1, top: [32, 82, 148], mid: [80, 112, 160], low: [255, 196, 110] },
];
/** Days out at which the sky is fully night. */
const FULL_NIGHT = 170;

export const dawn = (daysLeft: number) => Math.min(1, Math.max(0, 1 - daysLeft / FULL_NIGHT));

type Rgb = number[];
const lerp = (a: Rgb, b: Rgb, t: number) => a.map((v, n) => Math.round(v + (b[n] - v) * t));
export const rgb = (c: Rgb, alpha = 1) => `rgb(${c.join(" ")} / ${alpha})`;

export function skyColors(p: number) {
  const i = Math.max(0, STOPS.findLastIndex((s) => s.at <= p));
  const a = STOPS[i], b = STOPS[Math.min(i + 1, STOPS.length - 1)];
  const t = a === b ? 0 : (p - a.at) / (b.at - a.at);
  return { top: lerp(a.top, b.top, t), mid: lerp(a.mid, b.mid, t), low: lerp(a.low, b.low, t) };
}

/** Mixes two colours by p, for things that warm up as the sun rises. */
export const warm = (night: Rgb, day: Rgb, p: number) => lerp(night, day, p);
