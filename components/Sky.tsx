"use client";
import { daysBetween } from "@/lib/dates";
import { dawn } from "@/lib/sky";
import { useApp } from "./context";
import { Birds, Clouds, Horizon, Moon, nightness, ShootingStars, skyGradient, Stars, Sun } from "./Scene";
import { Avatar } from "./ui";

export function Sky({ children }: { children: React.ReactNode }) {
  const { core, me, dayOf, today, snaps } = useApp();
  const p = dawn(daysBetween(today, dayOf(me.user_id)));
  const night = nightness(p);
  const friends = core.members.filter((m) => m.status === "approved");
  const many = friends.length > 8;
  const sent = new Set(snaps.filter((s) => !s.throwback && s.taken_on === today).map((s) => s.user_id));

  return (
    <header className="relative overflow-hidden" style={{ background: skyGradient(p) }}>
      <Stars opacity={night} />
      {night > 0.15 && <ShootingStars />}
      <Moon opacity={night} />
      <Sun p={p} />
      <Clouds p={p} />
      <Birds p={p} />

      <div className="relative px-5 pb-6 pt-[calc(1.1rem+env(safe-area-inset-top))]">{children}</div>
      <Horizon p={p} className="relative -mb-px mt-14 block h-[124px] w-full" />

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
