"use client";
import { useCallback, useEffect, useState } from "react";
import { Moon, Sun, Sunrise, Sunset, X } from "lucide-react";
import { daysBetween } from "@/lib/dates";
import { type Period, periodOf, pickNote } from "@/lib/nudges";
import { useApp } from "./context";
import { hourNow } from "./Scene";

const LAST_SHOWN = "tilwewalk-note";
/** A note shows when the app is opened, unless one showed this recently. */
const GAP = 40 * 60_000;
const LOOK: Record<Period, { label: string; Icon: typeof Sun; tint: string }> = {
  morning: { label: "Good morning", Icon: Sunrise, tint: "bg-[#ffb48a] text-ink" },
  afternoon: { label: "This afternoon", Icon: Sun, tint: "bg-sun text-ink" },
  evening: { label: "This evening", Icon: Sunset, tint: "bg-[#ff8fb1] text-ink" },
  night: { label: "Late night", Icon: Moon, tint: "bg-[#8d8cff] text-ink" },
};

/** A friendly note that drops in on its own: when you open the app, then now and then while it is open. */
export function Nudge({ paused }: { paused: boolean }) {
  const { me, today, dayOf } = useApp();
  const [note, setNote] = useState<{ text: string; period: Period } | null>(null);
  const name = me.display_name.split(" ")[0];
  const days = daysBetween(today, dayOf(me.user_id));

  const show = useCallback(() => {
    if (paused || document.hidden) return;
    const hour = hourNow();
    setNote({ text: pickNote(hour, { name, days }), period: periodOf(hour) });
    localStorage.setItem(LAST_SHOWN, String(Date.now()));
  }, [paused, name, days]);

  useEffect(() => {
    let soon: ReturnType<typeof setTimeout> | undefined;
    let later: ReturnType<typeof setTimeout> | undefined;
    // Then at a random moment 30 to 90 minutes on, and again after that.
    const plan = () => {
      clearTimeout(later);
      later = setTimeout(() => { show(); plan(); }, (30 + Math.random() * 60) * 60_000);
    };
    const opened = () => {
      if (document.hidden) return;
      const previewing = new URLSearchParams(location.search).has("hour");
      const last = Number(localStorage.getItem(LAST_SHOWN)) || 0;
      clearTimeout(soon);
      if (previewing || Date.now() - last > GAP) soon = setTimeout(show, 1800);
      plan();
    };
    opened();
    document.addEventListener("visibilitychange", opened);
    return () => { clearTimeout(soon); clearTimeout(later); document.removeEventListener("visibilitychange", opened); };
  }, [show]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 9000);
    return () => clearTimeout(t);
  }, [note]);

  if (!note) return null;
  const { label, Icon, tint } = LOOK[note.period];
  return (
    <div role="status" className="note-in fixed inset-x-4 top-[calc(.75rem+env(safe-area-inset-top))] z-40 mx-auto max-w-[480px]">
      <div className="flex items-center gap-3 rounded-[22px] bg-solid/95 p-3 pr-1.5 shadow-[0_12px_40px_rgb(0_0_0/.45)] ring-1 ring-white/15 backdrop-blur">
        <span className={`grid size-11 shrink-0 place-items-center rounded-full ${tint}`}><Icon size={22} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-wider text-soft">{label}</p>
          <p className="hand text-[1.45rem] leading-tight [overflow-wrap:anywhere]">{note.text}</p>
        </div>
        <button className="icon-btn text-soft" aria-label="Dismiss note" onClick={() => setNote(null)}><X size={20} /></button>
      </div>
    </div>
  );
}
