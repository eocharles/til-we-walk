"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { countdownLabel } from "@/lib/dates";
import type { Snap } from "@/lib/types";
import { useApp } from "./context";

const TINTS = ["#ffb59f", "#ffd98a", "#a9dcc3", "#a8cdf5", "#d9bdf2", "#f3b6cf", "#c8d98f", "#9fdbe0"];

export function Avatar({ name, id, size = 40, dim = false }: { name: string; id: string; size?: number; dim?: boolean }) {
  const tint = TINTS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
  return (
    <span aria-hidden className="display grid shrink-0 place-items-center rounded-full font-bold"
      style={{ width: size, height: size, fontSize: size * 0.4, color: dim ? "#b4badf" : "#0c1130", background: dim ? "#2c3568" : tint }}>
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

export function Modal({ title, onClose, children, full = false, hideTitle = false }: {
  title: string; onClose: () => void; children: React.ReactNode; full?: boolean; hideTitle?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} className={full ? "full" : "sheet"} aria-label={title}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}
      onClick={(e) => { if (e.target === e.currentTarget && !full) onClose(); }}>
      {!hideTitle && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{title}</h2>
          <button className="icon-btn bg-raised" onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
      )}
      {children}
    </dialog>
  );
}

/** Loads a private file through a temporary link, and fetches a new link if the old one expired. */
export function Media({ mediaKey, video = false, alt = "", className, autoPlay = false }: {
  mediaKey: string; video?: boolean; alt?: string; className?: string; autoPlay?: boolean;
}) {
  const { store } = useApp();
  const [loaded, setLoaded] = useState<{ key: string; url: string } | null>(null);
  const retried = useRef(false);
  useEffect(() => {
    let live = true;
    retried.current = false;
    store.mediaUrl(mediaKey).then((url) => live && setLoaded({ key: mediaKey, url }), () => {});
    return () => { live = false; };
  }, [mediaKey, store]);
  const retry = () => {
    if (retried.current) return;
    retried.current = true;
    store.mediaUrl(mediaKey, true).then((url) => setLoaded({ key: mediaKey, url }), () => {});
  };
  if (loaded?.key !== mediaKey) return <div className={`${className} bg-raised`} />;
  if (video) {
    return <video src={loaded.url} className={className} controls={!autoPlay} autoPlay={autoPlay} muted={autoPlay}
      playsInline loop aria-label={alt} onError={retry} />;
  }
  // Private, short-lived links can't go through the Next.js image optimiser.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={loaded.url} alt={alt} className={className} onError={retry} decoding="async" />;
}

export function useSnapText(s: Snap) {
  const { person, dayOf } = useApp();
  const name = person(s.user_id)?.display_name ?? "Someone";
  return { name, label: countdownLabel(s.taken_on, dayOf(s.user_id)), alt: s.caption || `${s.kind} from ${name}` };
}
