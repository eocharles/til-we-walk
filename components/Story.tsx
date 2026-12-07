"use client";
import { useEffect, useState } from "react";
import { Pause, Play, X } from "lucide-react";
import { formatDay } from "@/lib/dates";
import type { Snap } from "@/lib/types";
import { Media, Modal, useSnapText } from "./ui";

/** Plays snaps one after another. Used for the weekly recap and the finale. */
export function Story({ title, snaps, onClose }: { title: string; snaps: Snap[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const snap = snaps[i];
  const { name, label, alt } = useSnapText(snap);
  useEffect(() => {
    if (paused || i === snaps.length - 1) return;
    const t = setTimeout(() => setI(i + 1), snap.kind === "video" ? 10_000 : 3800);
    return () => clearTimeout(t);
  }, [i, paused, snaps.length, snap.kind]);

  return (
    <Modal title={title} onClose={onClose} full hideTitle>
      <div className="relative mx-auto h-full max-w-[520px] overflow-hidden">
        <Media key={snap.id} mediaKey={snap.media_key} video={snap.kind === "video"} autoPlay alt={alt} className="absolute inset-0 h-full w-full object-cover" />
        <button className="absolute inset-y-0 left-0 w-1/3" aria-label="Previous" onClick={() => setI(Math.max(0, i - 1))} />
        <button className="absolute inset-y-0 right-0 w-2/3" aria-label="Next" onClick={() => (i < snaps.length - 1 ? setI(i + 1) : onClose())} />
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-ink/90 to-transparent px-4 pb-12 pt-[calc(.8rem+env(safe-area-inset-top))]">
          <div className="h-1 overflow-hidden rounded-full bg-white/30">
            <div className="h-full rounded-full bg-sun transition-[width]" style={{ width: `${((i + 1) / snaps.length) * 100}%` }} />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <h2 className="flex-1 text-xl font-bold">{title}</h2>
            <button className="icon-btn pointer-events-auto bg-ink/70" onClick={() => setPaused(!paused)} aria-label={paused ? "Play" : "Pause"}>{paused ? <Play size={18} /> : <Pause size={18} />}</button>
            <button className="icon-btn pointer-events-auto bg-ink/70" onClick={onClose} aria-label="Close"><X size={20} /></button>
          </div>
        </div>
        <div className="snap-fade pointer-events-none absolute inset-x-0 bottom-0 p-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-28">
          <p className="display text-[clamp(2rem,10.5vw,3.2rem)] font-extrabold leading-none tracking-tight">{label}</p>
          <p className="mt-2 text-lg [overflow-wrap:anywhere]">{name}{snap.caption && `: ${snap.caption}`}</p>
          <p className="text-white/85">{formatDay(snap.taken_on, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</p>
        </div>
      </div>
    </Modal>
  );
}
