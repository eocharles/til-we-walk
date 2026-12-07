"use client";
import { daysBetween } from "@/lib/dates";
import { dawn, rgb, skyColors, warm } from "@/lib/sky";
import { useApp } from "./context";
import { Avatar } from "./ui";

// Fixed positions so the sky looks the same every visit and on the server.
const STARS = Array.from({ length: 60 }, (_, i) => ({
  x: (i * 61.8) % 100, y: (i * 37.3) % 66, r: 0.6 + (i % 3) * 0.5,
  delay: (i * 0.37) % 5, length: 2.6 + (i % 5) * 0.7, bright: i % 9 === 0,
}));
const WINDOWS = [[11, 46], [18, 46], [11, 53], [24, 53], [40, 38], [47, 38], [40, 45], [53, 45], [47, 52], [68, 30], [84, 46], [91, 46], [91, 53], [104, 51],
  [111, 51], [323, 44], [330, 44], [347, 38], [356, 38], [351, 46]];

export function Sky({ children }: { children: React.ReactNode }) {
  const { core, me, dayOf, today, snaps } = useApp();
  const p = dawn(daysBetween(today, dayOf(me.user_id)));
  const { top, mid, low } = skyColors(p);
  const night = Math.max(0, 1 - p * 1.3);
  const friends = core.members.filter((m) => m.status === "approved");
  const many = friends.length > 8;
  const sent = new Set(snaps.filter((s) => !s.throwback && s.taken_on === today).map((s) => s.user_id));
  const cloud = rgb(warm([92, 82, 150], [255, 172, 140], p), 0.55);

  return (
    <header className="relative overflow-hidden" style={{ background: `linear-gradient(${rgb(top)}, ${rgb(mid)} 52%, ${rgb(low)} 86%)` }}>
      {/* Stars, twinkling */}
      <svg aria-hidden className="absolute inset-0 h-full w-full" style={{ opacity: night }}>
        {STARS.map((s, i) => (
          <circle key={i} className="twinkle" cx={`${s.x}%`} cy={`${s.y}%`} r={s.bright ? s.r + 0.6 : s.r} fill={s.bright ? "#fff4d6" : "#fff"}
            style={{ animationDelay: `${s.delay}s`, animationDuration: `${s.length}s` }} />
        ))}
      </svg>
      {night > 0.15 && <>
        <span aria-hidden className="shooting-star" style={{ top: "12%", left: "62%", animationDelay: "2s" }} />
        <span aria-hidden className="shooting-star" style={{ top: "26%", left: "30%", animationDelay: "8.5s" }} />
      </>}

      {/* Crescent moon, fading as morning comes */}
      <div aria-hidden className="absolute right-7 top-[calc(4.5rem+env(safe-area-inset-top))] size-11 rounded-full"
        style={{ opacity: night, boxShadow: "inset -11px 5px 0 0 #fff1cf", filter: "drop-shadow(0 0 10px rgb(255 241 207 / .45))", transform: "rotate(-18deg)" }} />

      {/* Sun */}
      <div aria-hidden className="absolute inset-x-0 flex justify-center" style={{ bottom: -130 + p * 175 }}>
        <div className="sunrise size-[190px] rounded-full" style={{ background: "#ffe2a0", boxShadow: `0 0 ${90 + p * 60}px ${45 + p * 30}px rgb(255 190 110 / ${0.35 + p * 0.25})` }} />
      </div>

      {/* Clouds that catch the light */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[92px] h-36">
        <span className="drift absolute left-[-10%] top-6 h-9 w-48 rounded-full blur-md" style={{ background: cloud }} />
        <span className="drift drift-slow absolute left-[48%] top-0 h-7 w-40 rounded-full blur-md" style={{ background: cloud }} />
        <span className="drift absolute left-[70%] top-16 h-6 w-32 rounded-full blur-md" style={{ background: cloud, animationDelay: "-20s" }} />
      </div>

      {p > 0.55 && (
        <svg aria-hidden viewBox="0 0 60 20" className="birds absolute left-[18%] top-[38%] w-16" style={{ opacity: (p - 0.55) * 2.2 }}>
          <path d="M2 8q5-5 9 0q4-5 9 0M30 4q4-4 7 0q3-4 7 0M18 16q3-3 6 0q3-3 6 0" fill="none" stroke="#1c2350" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      )}

      <div className="relative px-5 pb-6 pt-[calc(1.1rem+env(safe-area-inset-top))]">{children}</div>

      {/* Layered hills with a little campus on the far one */}
      <svg aria-hidden viewBox="0 0 400 130" preserveAspectRatio="none" className="relative -mb-px mt-14 block h-[124px] w-full">
        <path d="M0 34Q60 8 140 26T290 14T400 28V130H0z" fill={rgb(warm([52, 44, 104], [112, 78, 132], p))} />
        <g fill={rgb(warm([30, 30, 78], [70, 56, 110], p))}>
          <path d="M0 52Q80 30 170 40T400 44V130H0z" />
          {/* A little campus: halls, a clock tower, and one on the far side */}
          <path d="M6 52V34h24v18zM34 52V26h26v26zM60 52V20h6l3-12 3 12h6v32zM78 52V32h22v20zM100 52V38h18v14z" />
          <path d="M318 48V30h20v18zM340 48V24l12-8 12 8v24z" />
        </g>
        <g fill="#ffd98a" opacity={Math.max(0, 0.95 - p * 1.1)}>
          {WINDOWS.map(([x, y], i) => <rect key={i} x={x} y={y - 8} width="3" height="3.4" rx=".5" className={i % 4 === 0 ? "twinkle-slow" : undefined} />)}
        </g>
        <path d="M0 64Q200 2 400 64V130H0z" fill="#0c1130" />
      </svg>

      <ul className="absolute inset-x-3 bottom-3 flex justify-center" aria-label="Who has sent a snap today">
        {friends.map((m, i) => {
          // Follow the curve of the hill: highest in the middle.
          const x = friends.length > 1 ? (i / (friends.length - 1)) * 2 - 1 : 0;
          const lit = sent.has(m.user_id);
          return (
            <li key={m.user_id} className="flex min-w-0 flex-1 flex-col items-center" style={{ maxWidth: 58, transform: `translateY(${-(1 - x * x) * 16}px)` }}>
              <span className="rounded-full" style={lit ? { boxShadow: "0 0 16px 3px rgb(255 207 112 / .6)" } : undefined}>
                <Avatar name={m.display_name} id={m.user_id} size={many ? 22 : 36} dim={!lit} />
              </span>
              <span className={many ? "sr-only" : "mt-1 w-full truncate text-center text-xs text-soft"}>
                {m.user_id === me.user_id ? "You" : m.display_name}<span className="sr-only">{lit ? " sent one today" : " nothing yet today"}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </header>
  );
}
