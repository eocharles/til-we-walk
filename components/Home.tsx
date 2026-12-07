"use client";
import { useEffect, useState } from "react";
import { Camera, ChevronRight, Heart, LockKeyhole, MessageCircle, Play } from "lucide-react";
import { addDays, daysBetween, formatDay, isSunday, untilMidnight, weekStart } from "@/lib/dates";
import { pickHighlights } from "@/lib/highlights";
import type { Snap } from "@/lib/types";
import { useApp } from "./context";
import { PhoneSetup } from "./PhoneSetup";
import { Sky } from "./Sky";
import { Avatar, Media, useSnapText } from "./ui";

const tile = "relative overflow-hidden rounded-[26px] p-4 text-left";
const glass = `${tile} bg-panel ring-1 ring-white/10`;

export function Home() {
  const { store, core, me, today, dayOf, snaps, openStory, openCamera, run, goTo } = useApp();
  const day = dayOf(me.user_id);
  const left = daysBetween(today, day);
  const latest = snaps.filter((s) => !s.throwback).slice(0, 13);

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
              <span className="mt-4 text-2xl font-bold">{left === 1 ? "day" : "days"} ’til we walk</span>
            </h1>
            <p className="mt-1 text-white/90"><Clock /> left of today</p>
            <p className="text-white/90">{formatDay(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
          </>
        ) : (
          <>
            <h1 className="mt-8 text-[clamp(3.6rem,19vw,6rem)] font-extrabold leading-[.9] tracking-[-.04em]">{left === 0 ? "Today, we walk" : "We walked"}</h1>
            <p className="mt-4 text-lg">{left === 0 ? "All of it led here. Congratulations." : `Graduated ${formatDay(day, { month: "long", day: "numeric", year: "numeric" })}.`}</p>
            <button className="btn btn-sun mt-5" onClick={finale}><Play size={18} fill="currentColor" aria-hidden /> Watch the whole story</button>
          </>
        )}
      </Sky>

      <div className="space-y-9 px-4 pt-5">
        <PhoneSetup />
        <div className="grid grid-cols-2 gap-3">
          <TodayTile />
          <RecapTile />
          <NextTile />
          <WeekTile />
          <BucketTile />
          <CapsuleTile />
        </div>

        <section aria-labelledby="latest">
          <div className="mb-4 flex items-end justify-between">
            <h2 id="latest" className="text-3xl font-extrabold tracking-tight">Latest snaps</h2>
            <button className="flex min-h-11 items-center font-semibold text-sun" onClick={() => goTo("archive")}>See all<ChevronRight size={18} aria-hidden /></button>
          </div>
          {latest.length ? (
            <>
              <Polaroid snap={latest[0]} tilt={-1.2} big />
              <div className="mt-5 columns-2 gap-4">
                {latest.slice(1).map((s, i) => <Polaroid key={s.id} snap={s} tilt={i % 2 ? 1.8 : -1.6} square={i % 3 === 1} />)}
              </div>
            </>
          ) : (
            <div className={`${glass} space-y-3`}><p>Nothing here yet. Be the first to send one.</p>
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

function TodayTile() {
  const { core, me, today, snaps, openCamera } = useApp();
  const people = core.members.filter((m) => m.status === "approved");
  const sent = new Set(snaps.filter((s) => !s.throwback && s.taken_on === today).map((s) => s.user_id));
  const mine = sent.has(me.user_id);
  return (
    <section className={`${tile} col-span-2 p-5 text-ink`} style={{ background: "linear-gradient(135deg, #ffd98a, #ffb59f 55%, #f39ac0)" }} aria-labelledby="today">
      <span aria-hidden className="absolute -right-10 -top-12 size-40 rounded-full bg-white/30" />
      <span aria-hidden className="absolute -right-2 top-16 size-16 rounded-full bg-white/25" />
      <p className="relative text-xs font-bold uppercase tracking-[.14em] opacity-70">Today</p>
      <h2 id="today" className="relative mt-1 text-[2rem] font-extrabold leading-none tracking-tight">{mine ? "You’re in today" : "Your turn"}</h2>
      <p className="relative mt-1 font-medium">{sent.size} of {people.length} sent a snap today</p>
      <div className="relative mt-3 flex items-center justify-between gap-3">
        <div className="flex -space-x-2">
          {people.slice(0, 7).map((m) => (
            <span key={m.user_id} className={`rounded-full ring-[3px] ring-[#ffc6a8] ${sent.has(m.user_id) ? "" : "opacity-45 grayscale"}`}>
              <Avatar name={m.display_name} id={m.user_id} size={32} />
            </span>
          ))}
          {people.length > 7 && <span className="grid size-8 place-items-center rounded-full bg-ink text-xs font-bold text-white ring-[3px] ring-[#ffc6a8]">+{people.length - 7}</span>}
        </div>
        {!mine && <button className="btn shrink-0 bg-ink text-white" onClick={() => openCamera()}><Camera size={18} aria-hidden /> Send</button>}
      </div>
    </section>
  );
}

function RecapTile() {
  const { store, today, run, openStory } = useApp();
  // On Sunday the recap covers this week; the rest of the time it's last week's.
  const monday = addDays(weekStart(today), isSunday(today) ? 0 : -7);
  const open = () => run(async () => {
    const week = (await store.listSnaps({ from: monday, to: addDays(monday, 6), limit: 1000 })).filter((s) => !s.throwback);
    if (!week.length) throw new Error("No snaps that week.");
    openStory("The week’s best", pickHighlights(week, 14));
  });
  return (
    <button onClick={open} className={`${tile} flex aspect-square flex-col justify-between`} style={{ background: "linear-gradient(150deg, #7b5cff, #c86bd6 60%, #ff8fa3)" }}>
      <span className="grid size-12 place-items-center rounded-full bg-white text-[#5b3fd6] shadow-lg"><Play size={20} fill="currentColor" aria-hidden /></span>
      <span>
        <span className="display block text-xl font-extrabold leading-tight">{isSunday(today) ? "This week’s" : "Last week’s"} recap</span>
        <span className="text-sm text-white/90">{formatDay(monday, { month: "short", day: "numeric" })} to {formatDay(addDays(monday, 6), { month: "short", day: "numeric" })}</span>
      </span>
    </button>
  );
}

function NextTile() {
  const { core, me, today, dayOf, goTo } = useApp();
  const mine = dayOf(me.user_id);
  const next = [
    ...core.milestones.map((m) => ({ title: m.title, day: m.day })),
    ...core.ceremonies.map((c) => ({ title: c.label, day: c.day })),
    ...[150, 100, 75, 50, 30, 14, 7].map((n) => ({ title: `${n} days to go`, day: addDays(mine, -n) })),
  ].filter((i) => i.day > today).sort((a, b) => a.day.localeCompare(b.day))[0];
  const n = next ? daysBetween(today, next.day) : 0;
  return (
    <button onClick={() => goTo("together")} className={`${glass} flex aspect-square flex-col justify-between`}>
      <span className="text-xs font-bold uppercase tracking-[.14em] text-soft">Next up</span>
      {next ? (
        <span>
          <span className="display block text-4xl font-extrabold leading-none text-sun">{n === 1 ? "Tmrw" : `${n}d`}</span>
          <span className="mt-1.5 line-clamp-2 block font-semibold leading-snug">{next.title}</span>
          <span className="text-sm text-soft">{formatDay(next.day)}</span>
        </span>
      ) : <span className="font-semibold">You made it.</span>}
    </button>
  );
}

function WeekTile() {
  const { core, me, today, goTo } = useApp();
  const people = core.members.filter((m) => m.status === "approved");
  return (
    <button onClick={() => goTo("group")} className={`${glass} col-span-2`}>
      <span className="text-xs font-bold uppercase tracking-[.14em] text-soft">Graduation week</span>
      <span className="mt-3 grid grid-cols-4 gap-2">
        {core.ceremonies.map((c) => {
          const who = people.filter((m) => m.ceremony_id === c.id);
          const isMine = c.id === me.ceremony_id;
          const gone = c.day < today;
          return (
            <span key={c.id} className={`flex flex-col rounded-[18px] p-2.5 ${isMine ? "bg-sun text-ink" : "bg-white/6"} ${gone ? "opacity-55" : ""}`}>
              <span className="text-xs font-bold uppercase opacity-75">{formatDay(c.day, { weekday: "short" })}</span>
              <span className="display text-2xl font-extrabold leading-none">{formatDay(c.day, { day: "numeric" })}</span>
              <span className="mt-1 line-clamp-2 text-[11px] font-semibold leading-tight">{c.label}</span>
              <span className="mt-2 flex -space-x-1.5">
                {who.slice(0, 3).map((m) => <Avatar key={m.user_id} name={m.display_name} id={m.user_id} size={20} />)}
                {who.length > 3 && <span className="pl-2 text-xs font-bold">+{who.length - 3}</span>}
              </span>
            </span>
          );
        })}
      </span>
    </button>
  );
}

function BucketTile() {
  const { core, goTo } = useApp();
  const done = core.bucket.filter((b) => b.done_at).length;
  const total = core.bucket.length;
  const share = total ? done / total : 0;
  const nextUp = core.bucket.find((b) => !b.done_at);
  return (
    <button onClick={() => goTo("together")} className={`${tile} flex flex-col gap-3`} style={{ background: "linear-gradient(160deg, #1f6f6b, #18405e)" }}>
      <span className="flex items-center gap-3">
        <svg viewBox="0 0 44 44" className="size-12 shrink-0 -rotate-90" aria-hidden>
          <circle cx="22" cy="22" r="18" fill="none" stroke="rgb(255 255 255 / .18)" strokeWidth="5" />
          <circle cx="22" cy="22" r="18" fill="none" stroke="#7ef0c8" strokeWidth="5" strokeLinecap="round"
            strokeDasharray={`${share * 113.1} 113.1`} />
        </svg>
        <span className="display text-2xl font-extrabold leading-none">{done}/{total}</span>
      </span>
      <span>
        <span className="block font-bold leading-tight">Before we graduate</span>
        <span className="line-clamp-2 text-sm text-white/85">{nextUp ? `Next: ${nextUp.title}` : total ? "All done!" : "Add the first idea"}</span>
      </span>
    </button>
  );
}

function CapsuleTile() {
  const { core, goTo } = useApp();
  const open = core.capsules.filter((c) => c.is_open).length;
  const sealed = core.capsules.length - open;
  return (
    <button onClick={() => goTo("together")} className={`${glass} flex flex-col gap-3`}>
      <span className="grid size-12 place-items-center rounded-full bg-[#2b2f6b] text-sun"><LockKeyhole size={22} aria-hidden /></span>
      <span>
        <span className="block font-bold leading-tight">{open ? `${open} capsule${open === 1 ? "" : "s"} to open` : `${sealed} sealed capsule${sealed === 1 ? "" : "s"}`}</span>
        <span className="text-sm text-soft">{open ? "Your letters are ready" : "Letters for graduation day"}</span>
      </span>
    </button>
  );
}

function Polaroid({ snap, tilt, big = false, square = false }: { snap: Snap; tilt: number; big?: boolean; square?: boolean }) {
  const { openSnap, today } = useApp();
  const { name, label, alt } = useSnapText(snap);
  return (
    <button onClick={() => openSnap(snap)} style={{ rotate: `${tilt}deg` }}
      className={`mb-5 block w-full break-inside-avoid rounded-[6px] bg-[#fdf8ef] text-left text-ink shadow-[0_14px_34px_rgb(0_0_0/.42)] transition-transform active:scale-[.98] ${big ? "p-3 pb-4" : "p-2 pb-3"}`}>
      <span className="relative block overflow-hidden rounded-[3px]">
        <Media mediaKey={snap.kind === "video" ? snap.thumb_key : snap.media_key} alt={alt}
          className={`w-full object-cover ${square ? "aspect-square" : "aspect-[4/5]"}`} />
        <span className={`absolute left-2 top-2 rounded-full bg-ink/80 font-bold text-sun ${big ? "px-3 py-1.5 text-sm" : "px-2 py-1 text-[11px]"}`}>{label}</span>
        {snap.kind === "video" && <span className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-ink/75 text-white"><Play size={14} fill="currentColor" aria-label="Video" /></span>}
      </span>
      <span className={`hand mt-2 line-clamp-2 block leading-[1.05] [overflow-wrap:anywhere] ${big ? "text-[1.7rem]" : "text-xl"}`}>{snap.caption || name}</span>
      <span className={`mt-1 flex items-center justify-between gap-2 font-semibold text-[#55597a] ${big ? "text-sm" : "text-xs"}`}>
        <span className="truncate">{name}, {snap.taken_on === today ? "today" : formatDay(snap.taken_on, { month: "short", day: "numeric" })}</span>
        <span className="flex shrink-0 items-center gap-2">
          {snap.reactions.length > 0 && <span className="flex items-center gap-0.5"><Heart size={13} aria-label="Reactions" />{snap.reactions.length}</span>}
          {snap.replies.length > 0 && <span className="flex items-center gap-0.5"><MessageCircle size={13} aria-label="Replies" />{snap.replies.length}</span>}
        </span>
      </span>
    </button>
  );
}
