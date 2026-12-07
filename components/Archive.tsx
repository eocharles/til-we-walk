"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Play } from "lucide-react";
import { downloadZip } from "client-zip";
import { addDays, formatDay } from "@/lib/dates";
import { saveFile } from "@/lib/media";
import type { Snap } from "@/lib/types";
import { PageTitle } from "./Backdrop";
import { useApp } from "./context";
import { Media, useSnapText } from "./ui";

export function Archive() {
  const { snaps, loadMore, store, person, notify } = useApp();
  const [more, setMore] = useState(true);
  const [saving, setSaving] = useState("");
  const end = useRef<HTMLDivElement>(null);

  // Load the next page when the bottom of the list comes into view.
  useEffect(() => {
    if (!more) return;
    let busy = false;
    const seen = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting || busy) return;
      busy = true;
      try { setMore(await loadMore()); } catch (err) { notify((err as Error).message); }
      busy = false;
    }, { rootMargin: "600px" });
    seen.observe(end.current!);
    return () => seen.disconnect();
  }, [more, loadMore, notify, snaps.length]);

  const months = new Map<string, Snap[]>();
  for (const s of snaps) {
    const month = s.taken_on.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), s]);
  }

  const saveMonth = async (month: string) => {
    setSaving(month);
    try {
      const to = addDays(addDays(`${month}-28`, 4).slice(0, 8) + "01", -1);
      const all: Snap[] = [];
      for (let n = 1000; n === 1000;) {
        const got = await store.listSnaps({ from: `${month}-01`, to, offset: all.length, limit: 1000 });
        all.push(...got);
        n = got.length;
      }
      async function* files() {
        for (const [i, s] of all.entries()) {
          const res = await fetch(await store.mediaUrl(s.media_key, true));
          if (!res.ok) throw new Error("download");
          const ext = s.media_key.includes(".") ? s.media_key.split(".").pop() : "svg";
          const who = (person(s.user_id)?.display_name ?? "friend").replace(/[^\p{L}\p{N}]+/gu, "-");
          yield { name: `${s.taken_on}-${who}-${i + 1}.${ext}`, input: res };
        }
      }
      await saveFile(await downloadZip(files()).blob(), `til-we-walk-${month}.zip`);
    } catch { notify("The download didn't finish. Check your connection and try again."); }
    setSaving("");
  };

  return (
    <main className="px-4">
      <PageTitle title="Archive">Everything, kept. Add old photos too: tap the camera, then your library.</PageTitle>
      {[...months].map(([month, list]) => (
        <section key={month} className="mt-7" aria-label={formatDay(`${month}-01`, { month: "long", year: "numeric" })}>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-2xl font-bold">{formatDay(`${month}-01`, { month: "long", year: "numeric" })}</h2>
            <button className="flex min-h-11 items-center gap-1.5 font-semibold text-sun" disabled={Boolean(saving)} onClick={() => saveMonth(month)}>
              <Download size={18} aria-hidden />{saving === month ? "Saving…" : "Download"}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">{list.map((s) => <Tile key={s.id} snap={s} />)}</div>
        </section>
      ))}
      {!more && !snaps.length && <p className="card mt-6">Your first snap will show up here.</p>}
      <div ref={end} className="h-10" />
    </main>
  );
}

function Tile({ snap }: { snap: Snap }) {
  const { openSnap } = useApp();
  const { alt, label } = useSnapText(snap);
  return (
    <button onClick={() => openSnap(snap)} className="relative overflow-hidden rounded-2xl [content-visibility:auto]">
      <Media mediaKey={snap.thumb_key} alt={alt} className="aspect-[4/5] w-full object-cover" />
      {snap.kind === "video" && <Play size={18} fill="currentColor" className="absolute right-2 top-2 drop-shadow" aria-label="Video" />}
      <span className="snap-fade absolute inset-x-0 bottom-0 px-2 pb-1.5 pt-7 text-left text-xs font-semibold">{label}</span>
    </button>
  );
}
