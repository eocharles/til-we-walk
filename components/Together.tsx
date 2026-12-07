"use client";
import { useState } from "react";
import { CalendarPlus, Camera, Check, Lock, MailOpen, Plus, Trash2 } from "lucide-react";
import { formatDay } from "@/lib/dates";
import type { BucketItem, Capsule, Prepared } from "@/lib/types";
import { PageTitle } from "./Backdrop";
import { useApp } from "./context";
import { Media, Modal } from "./ui";

export function Together() {
  const { core, store, me, today, run, person } = useApp();
  const [writing, setWriting] = useState(false);
  const [reading, setReading] = useState<Capsule | null>(null);
  const [finishing, setFinishing] = useState<BucketItem | null>(null);
  const done = core.bucket.filter((b) => b.done_at).length;

  return (
    <main className="space-y-10 px-4">
      <PageTitle title="Together" />

      <section aria-labelledby="bucket">
        <div className="mb-3 flex items-baseline justify-between"><h2 id="bucket" className="text-2xl font-bold">Before we graduate</h2>
          <span className="text-soft">{done} of {core.bucket.length} done</span></div>
        <ul className="space-y-2">
          {core.bucket.map((b) => (
            <li key={b.id} className="flex items-center gap-3 rounded-[20px] bg-panel p-2.5">
              <button onClick={() => (b.done_at ? run(() => store.finishBucket(b.id, null, false)) : setFinishing(b))}
                aria-label={b.done_at ? `Mark "${b.title}" not done` : `Finish "${b.title}"`}
                className={`icon-btn ${b.done_at ? "bg-sun text-ink" : "border-2 border-[#6e78b5]"}`}>{b.done_at && <Check size={22} strokeWidth={3} />}</button>
              <span className={`min-w-0 flex-1 font-medium [overflow-wrap:anywhere] ${b.done_at ? "text-soft line-through" : ""}`}>{b.title}</span>
              <DoneSnap id={b.done_snap_id} />
              {(b.user_id === me.user_id || me.role === "owner") && (
                <button className="icon-btn text-soft" aria-label={`Delete "${b.title}"`} onClick={() => { if (confirm(`Delete "${b.title}"?`)) run(() => store.deleteBucket(b.id)); }}><Trash2 size={17} /></button>
              )}
            </li>
          ))}
        </ul>
        <AddForm label="Add something to do" onAdd={(f) => run(() => store.addBucket(String(f.get("title")).trim()))} maxLength={120} />
      </section>

      <section aria-labelledby="capsules">
        <h2 id="capsules" className="text-2xl font-bold">Time capsules</h2>
        <p className="mb-3 mt-1 text-soft">Write to a friend or your future self. It opens on their graduation day, not before.</p>
        <ul className="space-y-2">
          {core.capsules.map((c) => {
            const from = c.user_id === me.user_id ? "you" : person(c.user_id)?.display_name ?? "a friend";
            const to = c.recipient_id === me.user_id ? "you" : person(c.recipient_id)?.display_name ?? "a friend";
            return (
              <li key={c.id} className="flex items-center gap-3 rounded-[20px] bg-panel p-2.5">
                <span className={`icon-btn ${c.is_open ? "bg-sun text-ink" : "bg-raised"}`}>{c.is_open ? <MailOpen size={20} aria-hidden /> : <Lock size={18} aria-hidden />}</span>
                <span className="min-w-0 flex-1"><span className="block font-semibold">From {from}, to {to}</span>
                  <span className="text-sm text-soft">{c.is_open ? "Open" : `Sealed until ${formatDay(c.opens_on)}`}</span></span>
                {c.is_open && <button className="btn btn-sun" onClick={() => setReading(c)}>Read</button>}
                {c.user_id === me.user_id && !c.is_open && <button className="icon-btn text-soft" aria-label={`Delete capsule to ${to}`}
                  onClick={() => { if (confirm("Delete this capsule? It can't be undone.")) run(() => store.deleteCapsule(c.id)); }}><Trash2 size={17} /></button>}
              </li>
            );
          })}
        </ul>
        <button className="btn mt-3 w-full" onClick={() => setWriting(true)}><Plus size={19} aria-hidden /> Seal a capsule</button>
      </section>

      <section aria-labelledby="dates">
        <h2 id="dates" className="mb-3 text-2xl font-bold">Dates that matter</h2>
        <ul className="space-y-2">
          {core.milestones.map((m) => (
            <li key={m.id} className="flex min-h-14 items-center gap-3 rounded-[20px] bg-panel py-2 pl-4 pr-2">
              <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{m.title}</span><span className="text-soft">{formatDay(m.day)}</span>
              {(m.user_id === me.user_id || me.role === "owner") && <button className="icon-btn text-soft" aria-label={`Delete "${m.title}"`} onClick={() => { if (confirm(`Delete "${m.title}"?`)) run(() => store.deleteMilestone(m.id)); }}><Trash2 size={17} /></button>}
            </li>
          ))}
        </ul>
        <AddForm label="Last class, last exam…" date min={today} maxLength={60}
          onAdd={(f) => run(() => store.addMilestone(String(f.get("title")).trim(), String(f.get("day"))))} />
      </section>

      {writing && <WriteCapsule onClose={() => setWriting(false)} />}
      {reading && (
        <Modal title={`From ${reading.user_id === me.user_id ? "you" : person(reading.user_id)?.display_name ?? "a friend"}`} onClose={() => setReading(null)}>
          {reading.media_key && <Media mediaKey={reading.media_key} video={reading.media_kind === "video"} alt="Time capsule" className="mb-4 max-h-[60dvh] w-full rounded-2xl object-contain" />}
          <p className="whitespace-pre-wrap text-lg leading-relaxed [overflow-wrap:anywhere]">{reading.body}</p>
        </Modal>
      )}
      {finishing && <Finish item={finishing} onClose={() => setFinishing(null)} />}
    </main>
  );
}

function Finish({ item, onClose }: { item: BucketItem; onClose: () => void }) {
  const { store, run, openCamera } = useApp();
  return (
    <Modal title="You did it?" onClose={onClose}>
      <p className="mb-4 text-lg">{item.title}</p>
      <div className="space-y-2">
        <button className="btn btn-sun w-full" onClick={() => { onClose(); openCamera({ title: item.title, onSent: (id) => store.finishBucket(item.id, id, true) }); }}>
          <Camera size={19} aria-hidden /> Finish with a snap</button>
        <button className="btn w-full" onClick={() => { onClose(); run(() => store.finishBucket(item.id, null, true)); }}>Just tick it off</button>
      </div>
    </Modal>
  );
}

function DoneSnap({ id }: { id: string | null }) {
  const { snaps, openSnap } = useApp();
  const snap = snaps.find((s) => s.id === id);
  if (!snap) return null;
  return <button onClick={() => openSnap(snap)} aria-label="See the snap"><Media mediaKey={snap.thumb_key} className="size-11 rounded-xl object-cover" /></button>;
}

function AddForm({ label, onAdd, date, min, maxLength }: {
  label: string; onAdd: (f: FormData) => Promise<boolean>; date?: boolean; min?: string; maxLength: number;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <form className="mt-3 flex flex-wrap gap-2" onSubmit={async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const data = new FormData(form);
      if (!String(data.get("title")).trim()) return;
      setBusy(true);
      if (await onAdd(data)) form.reset();
      setBusy(false);
    }}>
      <input className={`field ${date ? "" : "!w-auto min-w-0 flex-1"}`} name="title" aria-label={label} placeholder={label} required maxLength={maxLength} />
      {date && <input className="field !w-auto min-w-0 flex-1" type="date" name="day" aria-label="Date" required min={min} />}
      <button className="icon-btn size-12 bg-sun text-ink" disabled={busy} aria-label="Add">{date ? <CalendarPlus size={20} /> : <Plus size={22} />}</button>
    </form>
  );
}

function WriteCapsule({ onClose }: { onClose: () => void }) {
  const { core, me, store, run, openCamera, dayOf } = useApp();
  const [to, setTo] = useState(me.user_id);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<Prepared | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Seal a capsule" onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        if (await run(() => store.addCapsule(to, body.trim(), file))) onClose();
        setBusy(false);
      }}>
        <label className="block space-y-1.5"><span className="text-sm font-semibold">For</span>
          <select className="field" value={to} onChange={(e) => setTo(e.target.value)}>
            {core.members.filter((m) => m.status === "approved").map((m) => <option key={m.user_id} value={m.user_id}>{m.user_id === me.user_id ? "My future self" : m.display_name}</option>)}
          </select></label>
        <label className="block space-y-1.5"><span className="text-sm font-semibold">Letter</span>
          <textarea className="field" rows={6} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <button type="button" className="btn w-full" onClick={() => openCamera({ title: "Add to capsule", onPicked: setFile })}>
          <Camera size={19} aria-hidden />{file ? `Replace the ${file.kind}` : "Add a photo or video"}</button>
        <p className="text-soft">Opens {formatDay(dayOf(to), { weekday: "long", month: "long", day: "numeric" })}. You won&apos;t be able to reread it before then.</p>
        <button className="btn btn-sun w-full" disabled={busy || (!body.trim() && !file)}><Lock size={18} aria-hidden />{busy ? "Sealing…" : "Seal it"}</button>
      </form>
    </Modal>
  );
}
