"use client";
import { useState } from "react";
import { Download, Send, Trash2, X } from "lucide-react";
import { formatDay } from "@/lib/dates";
import { burnCountdown, saveFile } from "@/lib/media";
import type { Snap } from "@/lib/types";
import { useApp } from "./context";
import { Avatar, Media, Modal, useSnapText } from "./ui";

const EMOJI = ["❤️", "😂", "🥹", "🔥", "🎓"];

export function SnapView({ snap, onClose }: { snap: Snap; onClose: () => void }) {
  const { store, me, person, run, notify } = useApp();
  const { name, label, alt } = useSnapText(snap);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = snap.reactions.find((r) => r.user_id === me.user_id)?.emoji;
  const date = formatDay(snap.taken_on, { month: "long", day: "numeric", year: "numeric" });

  const save = async () => {
    setBusy(true);
    try {
      // A fresh link: browsers can refuse to reuse an image they cached for display only.
      const url = await store.mediaUrl(snap.media_key, true);
      if (snap.kind === "photo") {
        await saveFile(await burnCountdown(url, label, `${name}, ${date}`), `til-we-walk-${snap.taken_on}.jpg`);
      } else {
        const res = await fetch(url);
        if (!res.ok) throw new Error("download");
        const blob = await res.blob();
        await saveFile(blob, `til-we-walk-${snap.taken_on}.${blob.type.includes("webm") ? "webm" : "mp4"}`);
      }
    } catch { notify("Couldn’t save that. Try again."); }
    setBusy(false);
  };

  return (
    <Modal title={`Snap from ${name}`} onClose={onClose} full hideTitle>
      <div className="mx-auto h-full max-w-[520px] overflow-y-auto overscroll-contain bg-ink">
        <div className="relative">
          <Media mediaKey={snap.media_key} video={snap.kind === "video"} alt={alt} className="max-h-[68dvh] min-h-64 w-full object-contain" />
          <button className="icon-btn absolute left-3 top-[calc(.75rem+env(safe-area-inset-top))] bg-ink/80" onClick={onClose} aria-label="Close"><X /></button>
        </div>
        <div className="space-y-5 p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="flex items-start gap-3">
            <Avatar name={name} id={snap.user_id} />
            <div className="min-w-0 flex-1">
              <p className="display text-2xl font-bold leading-tight">{label}</p>
              <p className="text-soft">{name}, {date}</p>
            </div>
            <button className="icon-btn bg-raised" onClick={save} disabled={busy} aria-label={snap.kind === "photo" ? "Save with countdown" : "Save video"}><Download size={20} /></button>
            {(snap.user_id === me.user_id || me.role === "owner") && (
              <button className="icon-btn bg-raised" aria-label="Delete snap" onClick={async () => {
                if (confirm("Delete this snap for everyone? It can’t be undone.") && await run(() => store.deleteSnap(snap.id))) onClose();
              }}><Trash2 size={20} /></button>
            )}
          </div>
          {snap.caption && <p className="text-lg [overflow-wrap:anywhere]">{snap.caption}</p>}

          <div className="flex gap-2" role="group" aria-label="React">
            {EMOJI.map((e) => {
              const count = snap.reactions.filter((r) => r.emoji === e).length;
              return (
                <button key={e} aria-pressed={mine === e} onClick={() => run(() => store.react(snap.id, mine === e ? null : e))}
                  className={`flex min-h-12 flex-1 items-center justify-center gap-1 rounded-full text-xl ${mine === e ? "bg-sun text-ink" : "bg-raised"}`}>
                  {e}{count > 0 && <span className="text-sm font-bold">{count}</span>}
                </button>
              );
            })}
          </div>

          <ul className="space-y-3">
            {snap.replies.map((r) => {
              const who = person(r.user_id)?.display_name ?? "Someone";
              return (
                <li key={r.id} className="flex items-start gap-2.5">
                  <Avatar name={who} id={r.user_id} size={32} />
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-panel px-3.5 py-2">
                    <p className="text-sm font-semibold text-soft">{who}</p>
                    <p className="[overflow-wrap:anywhere]">{r.body}</p>
                  </div>
                  {r.user_id === me.user_id && <button className="icon-btn text-soft" aria-label="Delete reply" onClick={() => run(() => store.deleteReply(r.id))}><X size={16} /></button>}
                </li>
              );
            })}
          </ul>
          <form className="flex gap-2" onSubmit={async (e) => {
            e.preventDefault();
            const body = text.trim();
            if (!body || busy) return;
            setBusy(true);
            if (await run(() => store.reply(snap.id, body))) setText("");
            setBusy(false);
          }}>
            <input className="field" aria-label="Reply" placeholder="Reply" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="send" />
            <button className="icon-btn !size-12 bg-sun text-ink" disabled={!text.trim() || busy} aria-label="Send reply"><Send size={19} /></button>
          </form>
        </div>
      </div>
    </Modal>
  );
}
