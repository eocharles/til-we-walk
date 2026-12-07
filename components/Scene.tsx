"use client";
import { useSyncExternalStore } from "react";
import { rgb, type Sky, skyAt } from "@/lib/sky";

// Pieces of the sky, shared by the landing page, the home screen and every tab.
// Positions are fixed so the sky looks the same on every visit and on the server.

const STARS = Array.from({ length: 70 }, (_, i) => ({
  x: (i * 61.8) % 100, y: (i * 37.3) % 66, r: 0.6 + (i % 3) * 0.5,
  delay: (i * 0.37) % 5, length: 2.6 + (i % 5) * 0.7, bright: i % 9 === 0,
}));
const WINDOWS = [[11, 46], [18, 46], [11, 53], [24, 53], [40, 38], [47, 38], [40, 45], [53, 45], [47, 52], [68, 30], [84, 46], [91, 46], [91, 53], [104, 51],
  [111, 51], [323, 44], [330, 44], [347, 38], [356, 38], [351, 46]];

// The sky follows the clock on this phone. Add ?hour=7 to any page to preview another time.
const tick = (change: () => void) => {
  const t = setInterval(change, 60_000);
  document.addEventListener("visibilitychange", change);
  return () => { clearInterval(t); document.removeEventListener("visibilitychange", change); };
};
export function hourNow() {
  const forced = new URLSearchParams(location.search).get("hour");
  if (forced !== null && Number(forced) >= 0 && Number(forced) < 24) return Number(forced);
  const d = new Date();
  return d.getHours() + Math.floor(d.getMinutes() / 5) / 12;
}
/** The local hour, in five-minute steps. The server always draws night. */
export const useHour = () => useSyncExternalStore(tick, hourNow, () => 22);
export const useSky = () => skyAt(useHour());

export const skyGradient = (s: Sky) => `linear-gradient(${rgb(s.top)}, ${rgb(s.mid)} 52%, ${rgb(s.low)} 86%)`;

export function Stars({ opacity, count = 70 }: { opacity: number; count?: number }) {
  return (
    <svg aria-hidden className="absolute inset-0 h-full w-full" style={{ opacity }}>
      {STARS.slice(0, count).map((s, i) => (
        <circle key={i} className="twinkle" cx={`${s.x}%`} cy={`${s.y}%`} r={s.bright ? s.r + 0.6 : s.r} fill={s.bright ? "#fff4d6" : "#fff"}
          style={{ animationDelay: `${s.delay}s`, animationDuration: `${s.length}s` }} />
      ))}
    </svg>
  );
}

export function ShootingStars() {
  return (
    <>
      <span aria-hidden className="shooting-star" style={{ top: "12%", left: "62%", animationDelay: "2s" }} />
      <span aria-hidden className="shooting-star" style={{ top: "26%", left: "30%", animationDelay: "8.5s" }} />
    </>
  );
}

export function Moon({ opacity, className = "right-7 top-[calc(4.5rem+env(safe-area-inset-top))] size-11" }: { opacity: number; className?: string }) {
  return (
    <div aria-hidden className={`absolute rounded-full ${className}`}
      style={{ opacity, boxShadow: "inset -11px 5px 0 0 #fff1cf", filter: "drop-shadow(0 0 10px rgb(255 241 207 / .45))", transform: "rotate(-18deg)" }} />
  );
}

export function Sun({ s, lift = 175 }: { s: Sky; lift?: number }) {
  if (s.sun <= 0) return null;
  return (
    <div aria-hidden className="absolute inset-x-0 flex justify-center" style={{ bottom: -130 + s.sun * lift }}>
      <div className="sunrise size-[190px] rounded-full"
        style={{ background: rgb(s.sunColor), boxShadow: `0 0 ${90 + s.sun * 60}px ${45 + s.sun * 30}px ${rgb(s.sunColor, 0.3 + s.sun * 0.25)}` }} />
    </div>
  );
}

export function Clouds({ s, className = "bottom-[92px]" }: { s: Sky; className?: string }) {
  const cloud = rgb(s.cloud, 0.55 + (1 - s.night) * 0.2);
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 h-36 ${className}`}>
      <span className="drift absolute left-[-10%] top-6 h-9 w-48 rounded-full blur-md" style={{ background: cloud }} />
      <span className="drift drift-slow absolute left-[48%] top-0 h-7 w-40 rounded-full blur-md" style={{ background: cloud }} />
      <span className="drift absolute left-[70%] top-16 h-6 w-32 rounded-full blur-md" style={{ background: cloud, animationDelay: "-20s" }} />
    </div>
  );
}

export function Birds({ s }: { s: Sky }) {
  if (s.birds <= 0) return null;
  return (
    <svg aria-hidden viewBox="0 0 60 20" className="birds absolute left-[18%] top-[38%] w-16" style={{ opacity: s.birds }}>
      <path d="M2 8q5-5 9 0q4-5 9 0M30 4q4-4 7 0q3-4 7 0M18 16q3-3 6 0q3-3 6 0" fill="none" stroke="#1c2350" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** Layered hills with a little campus whose windows are lit at night. */
export function Horizon({ s, className, front = "#0c1130" }: { s: Sky; className: string; front?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 400 130" preserveAspectRatio="none" className={className}>
      <path d="M0 34Q60 8 140 26T290 14T400 28V130H0z" fill={rgb(s.hillBack)} />
      <g fill={rgb(s.hillMid)}>
        <path d="M0 52Q80 30 170 40T400 44V130H0z" />
        <path d="M6 52V34h24v18zM34 52V26h26v26zM60 52V20h6l3-12 3 12h6v32zM78 52V32h22v20zM100 52V38h18v14z" />
        <path d="M318 48V30h20v18zM340 48V24l12-8 12 8v24z" />
      </g>
      <g fill="#ffd98a" opacity={s.lights}>
        {WINDOWS.map(([x, y], i) => <rect key={i} x={x} y={y - 8} width="3" height="3.4" rx=".5" className={i % 4 === 0 ? "twinkle-slow" : undefined} />)}
      </g>
      <path d="M0 64Q200 2 400 64V130H0z" fill={front} />
    </svg>
  );
}

/** The wordmark: a sun on the horizon and the name. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`display inline-flex items-center gap-2 text-lg font-extrabold tracking-tight ${className}`}>
      <svg aria-hidden viewBox="0 0 32 32" className="size-7">
        <circle cx="16" cy="21" r="9" fill="#ffcf70" />
        <path d="M2 21h28" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M16 4v4M6.5 8l2.6 2.8M25.5 8l-2.6 2.8" stroke="#ffcf70" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      ’til we walk
    </span>
  );
}
