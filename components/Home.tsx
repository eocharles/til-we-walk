"use client";
import { useEffect, useState } from "react";
import { Heart, MessageCircle, Play } from "lucide-react";
import { addDays, daysBetween, formatDay, isSunday, untilMidnight, weekStart } from "@/lib/dates";
import { pickHighlights } from "@/lib/highlights";
import type { Snap } from "@/lib/types";
import { useApp } from "./context";
import { PhoneSetup } from "./PhoneSetup";
import { Sky } from "./Sky";
import { Media, useSnapText } from "./ui";

export function Home() {
  const { store, core, me, today, dayOf, snaps, openStory, openCamera, run } = useApp();
  const day = dayOf(me.user_id);
  const left = daysBetween(today, day);
  const latest = snaps.filter((s) => !s.throwback).slice(0, 20);

  // On Sunday the recap covers this week; the rest of the time it's last week's.
  const monday = addDays(weekStart(today), isSunday(today) ? 0 : -7);
  const recap = () => run(async () => {
    const week = (await store.listSnaps({ from: monday, to: addDays(monday, 6), limit: 1000 })).filter((s) => !s.throwback);
    if (!week.length) throw new Error("No snaps that week.");
    openStory("The week’s best", pickHighlights(week, 14));
  });
  const finale = () => run(async () => {
    const all: Snap[] = [];
    for (let got = 1000; got === 1000;) {
      const page = await store.listSnaps({ offset: all.length, limit: 1000 });
      all.push(...page);
      got = page.length;
    }
    if (!all.length) throw new Error("No snaps yet.");
    openStory("We made it", pickHighlights(all, 60));
  });

  return (
    <main>
      <Sky>
        <p className="font-semibold text-white/90">{core.group.name}</p>
        {left > 0 ? (
          <>
            <h1 className="mt-5 flex flex-col">
              <span className="text-[clamp(7.5rem,42vw,12rem)] font-extrabold leading-[.8] tracking-[-.06em] tabular-nums">{left}</span>{" "}
              <span className="mt-4 text-2xl font-bold">{left === 1 ? "day" : "days"} to go</span>
            </h1>
            <p className="mt-1 text-white/90"><Clock /> left of today</p>
            <p className="text-white/90">{formatDay(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
          </>
        ) : (
          <>
            <h1 className="mt-8 text-[clamp(3.6rem,19vw,6rem)] font-extrabold leading-[.9] tracking-[-.04em]">{left === 0 ? "Today’s the day" : "You did it"}</h1>
            <p className="mt-4 text-lg">{left === 0 ? "All of it led here. Congratulations." : `Graduated ${formatDay(day, { month: "long", day: "numeric", year: "numeric" })}.`}</p>
            <button className="btn btn-sun mt-5" onClick={finale}><Play size={18} fill="currentColor" aria-hidden /> Watch the whole story</button>
          </>
        )}
      </Sky>

      <div className="space-y-8 px-4 pt-6">
        <PhoneSetup />
        <ComingUp />
        <button onClick={recap} className="flex w-full items-center gap-4 rounded-[22px] bg-[#ffb59f] p-5 text-left text-ink">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ink text-white"><Play size={20} fill="currentColor" aria-hidden /></span>
          <span>
            <span className="display block text-xl font-bold">{isSunday(today) ? "This week’s recap" : "Last week’s recap"}</span>
            {formatDay(monday, { month: "short", day: "numeric" })} to {formatDay(addDays(monday, 6), { month: "short", day: "numeric" })}
          </span>
        </button>

        <section aria-labelledby="latest">
          <h2 id="latest" className="mb-3 text-2xl font-bold">Latest snaps</h2>
          {latest.length ? <div className="space-y-5">{latest.map((s) => <SnapCard key={s.id} snap={s} />)}</div> : (
            <div className="card space-y-3"><p>Nothing here yet. Be the first to send one.</p>
              <button className="btn btn-sun" onClick={() => openCamera()}>Send a snap</button></div>
          )}
        </section>
      </div>
    </main>
  );
}

function Clock() {
  const { store, core } = useApp();
  const [now, setNow] = useState(() => store.now());
  useEffect(() => {
    const t = setInterval(() => setNow(store.now()), 1000);
    return () => clearInterval(t);
  }, [store]);
  return <span className="font-semibold tabular-nums">{untilMidnight(core.group.timezone, now)}</span>;
}

function ComingUp() {
  const { core, me, today, dayOf } = useApp();
  const mine = dayOf(me.user_id);
  const items = [
    ...core.milestones.map((m) => ({ title: m.title, day: m.day })),
    ...core.ceremonies.map((c) => ({ title: c.label, day: c.day })),
    ...[150, 100, 75, 50, 30, 14, 7].map((n) => ({ title: `${n} days to go`, day: addDays(mine, -n) })),
  ].filter((i) => i.day >= today).sort((a, b) => a.day.localeCompare(b.day)).slice(0, 6);
  if (!items.length) return null;
  return (
    <section aria-labelledby="soon">
      <h2 id="soon" className="mb-3 text-2xl font-bold">Coming up</h2>
      <ul className="-mx-4 flex snap-x scroll-pl-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {items.map((i, n) => {
          const d = daysBetween(today, i.day);
          return (
            <li key={n} className="w-40 shrink-0 snap-start rounded-[20px] bg-panel p-4">
              <p className="display text-lg font-bold text-sun">{d === 0 ? "Today" : d === 1 ? "Tomorrow" : `In ${d} days`}</p>
              <p className="mt-1 font-semibold leading-snug [overflow-wrap:anywhere]">{i.title}</p>
              <p className="mt-1 text-sm text-soft">{formatDay(i.day)}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function SnapCard({ snap }: { snap: Snap }) {
  const { openSnap, today } = useApp();
  const { name, label, alt } = useSnapText(snap);
  return (
    <button onClick={() => openSnap(snap)} className="relative block w-full overflow-hidden rounded-[28px] text-left">
      <Media mediaKey={snap.kind === "video" ? snap.thumb_key : snap.media_key} alt={alt} className="aspect-[4/5] w-full object-cover" />
      {snap.kind === "video" && <span className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-ink/70"><Play size={18} fill="currentColor" aria-label="Video" /></span>}
      <span className="snap-fade absolute inset-x-0 bottom-0 block p-5 pt-20">
        <span className="display block text-3xl font-bold tracking-tight">{label}</span>
        <span className="mt-1 block [overflow-wrap:anywhere]">{name}{snap.caption && `: ${snap.caption}`}</span>
        <span className="mt-2 flex items-center gap-4 text-sm text-white/90">
          <span>{snap.taken_on === today ? "Today" : formatDay(snap.taken_on)}</span>
          {snap.reactions.length > 0 && <span className="flex items-center gap-1"><Heart size={16} aria-label="Reactions" />{snap.reactions.length}</span>}
          {snap.replies.length > 0 && <span className="flex items-center gap-1"><MessageCircle size={16} aria-label="Replies" />{snap.replies.length}</span>}
        </span>
      </span>
    </button>
  );
}
