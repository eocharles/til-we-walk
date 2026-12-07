"use client";
import { daysBetween } from "@/lib/dates";
import { dawn, rgb, skyColors, warm } from "@/lib/sky";
import { useApp } from "./context";

const DOTS = Array.from({ length: 34 }, (_, i) => ({
  x: (i * 47.3 + 11) % 100, y: (i * 29.7 + 5) % 100, r: 1 + (i % 3) * 0.6, delay: (i * 0.53) % 6,
}));
// A fine grain so flat colour feels like paper rather than plastic.
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="160" height="160" filter="url(#n)" opacity=".5"/></svg>',
)}")`;

/** The slowly moving sky behind every screen. It follows the same sunrise as the home screen. */
export function Backdrop() {
  const { me, dayOf, today } = useApp();
  const p = dawn(daysBetween(today, dayOf(me.user_id)));
  const { top } = skyColors(p);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{ background: `linear-gradient(${rgb(warm([12, 17, 50], top, 0.35))}, #0c1130 55%, ${rgb(warm([14, 18, 52], [40, 26, 58], p))})` }}>
      <span className="glow absolute -left-[30vmax] -top-[25vmax] size-[80vmax] rounded-full"
        style={{ background: "radial-gradient(circle, rgb(120 96 255 / .22), transparent 62%)" }} />
      <span className="glow glow-slow absolute -bottom-[35vmax] -right-[30vmax] size-[85vmax] rounded-full"
        style={{ background: `radial-gradient(circle, ${rgb(warm([255, 120, 150], [255, 176, 110], p), 0.1 + p * 0.12)}, transparent 62%)` }} />
      <svg className="absolute inset-0 h-full w-full" style={{ opacity: 0.75 - p * 0.45 }}>
        {DOTS.map((d, i) => (
          <circle key={i} className="twinkle" cx={`${d.x}%`} cy={`${d.y}%`} r={d.r} fill="#fff"
            style={{ animationDelay: `${d.delay}s`, animationDuration: `${3.5 + (i % 4)}s` }} />
        ))}
      </svg>
      <div className="absolute inset-0 opacity-[.07] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}

/** Screen title with a small patch of sky behind it. */
export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="relative -mx-4 overflow-hidden px-4 pb-2 pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <svg aria-hidden className="absolute right-3 top-[calc(.6rem+env(safe-area-inset-top))] h-16 w-28">
        {[[12, 18, 1.4], [40, 8, 1], [66, 26, 1.8], [92, 12, 1.1], [104, 40, 1], [78, 50, 1.3]].map(([x, y, r], i) => (
          <circle key={i} className="twinkle" cx={x} cy={y} r={r} fill="#fff4d6" style={{ animationDelay: `${i * 0.7}s` }} />
        ))}
      </svg>
      <h1 className="relative text-4xl font-extrabold tracking-tight [overflow-wrap:anywhere]">{title}</h1>
      {children && <div className="relative mt-1 text-soft">{children}</div>}
    </div>
  );
}
