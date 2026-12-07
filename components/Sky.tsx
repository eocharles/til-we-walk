"use client";
import { useApp } from "./context";
import { Birds, Clouds, Horizon, Moon, ShootingStars, skyGradient, Stars, Sun, useSky } from "./Scene";
import { Avatar } from "./ui";

export function Sky({ children }: { children: React.ReactNode }) {
  const { core, me, today, snaps } = useApp();
  const s = useSky();
  const night = s.night;
  const friends = core.members.filter((m) => m.status === "approved");
  const many = friends.length > 8;
  const sent = new Set(snaps.filter((s) => !s.throwback && s.taken_on === today).map((s) => s.user_id));

  return (
    <header className="relative overflow-hidden" style={{ background: skyGradient(s) }}>
      <Stars opacity={night} />
      {night > 0.5 && <ShootingStars />}
      <Moon opacity={night} />
      <Sun s={s} />
      <Clouds s={s} />
      <Birds s={s} />

      <div className="relative px-5 pb-6 pt-[calc(1.1rem+env(safe-area-inset-top))]">{children}</div>
      <Horizon s={s} className="relative -mb-px mt-14 block h-[124px] w-full" />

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
