"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, SwitchCamera, X } from "lucide-react";
import { countdownLabel, localTime } from "@/lib/dates";
import { MAX_SECONDS, prepareFile, preparePhoto, prepareVideo } from "@/lib/media";
import type { Prepared } from "@/lib/types";
import { useApp, type CameraRequest } from "./context";
import { Modal } from "./ui";

export function Camera({ request, onClose }: { request: CameraRequest; onClose: () => void }) {
  const [shot, setShot] = useState<{ p: Prepared; fromLibrary: boolean } | null>(null);
  const done = (p: Prepared, fromLibrary: boolean) => {
    if (request.onPicked) {
      request.onPicked(p);
      onClose();
    } else setShot({ p, fromLibrary });
  };
  return (
    <Modal title={request.title ?? "Send a snap"} onClose={onClose} full hideTitle>
      {shot ? <Compose {...shot} request={request} onRetake={() => setShot(null)} onClose={onClose} />
        : <Viewfinder onDone={done} onClose={onClose} title={request.title} />}
    </Modal>
  );
}

function Viewfinder({ onDone, onClose, title }: { onDone: (p: Prepared, fromLibrary: boolean) => void; onClose: () => void; title?: string }) {
  const { today } = useApp();
  const view = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const [mode, setMode] = useState<"photo" | "video">("photo");
  const [front, setFront] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const canRecord = typeof MediaRecorder !== "undefined";

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("no camera");
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: front ? "user" : "environment", width: { ideal: 1920 }, height: { ideal: 1080 } },
          // Only ask for the microphone when it's needed.
          audio: mode === "video",
        });
        if (!live) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s;
        view.current!.srcObject = s;
        await view.current!.play().catch(() => {});
        if (live) setProblem("");
      } catch {
        if (live) setProblem("The camera isn’t available. Allow it in your browser settings, or pick from your library.");
      }
    })();
    return () => {
      live = false;
      if (recorder.current?.state === "recording") {
        recorder.current.onstop = null;
        recorder.current.stop();
      }
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
  }, [front, mode]);

  const fail = useCallback((e: unknown) => { setProblem((e as Error).message || "That didn’t work. Try again."); setBusy(false); }, []);

  const takePhoto = async () => {
    const v = view.current!;
    if (!v.videoWidth) return;
    setBusy(true);
    // Crop the widest 4:5 portrait out of the middle.
    const w = Math.round(Math.min(v.videoWidth, v.videoHeight * 0.8)), h = Math.round(w / 0.8);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    if (front) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, (v.videoWidth - w) / 2, (v.videoHeight - h) / 2, w, h, 0, 0, w, h);
    await preparePhoto(c, w, h, today).then((p) => onDone(p, false), fail);
  };

  const record = () => {
    if (recorder.current?.state === "recording") { recorder.current.stop(); return; }
    if (!stream.current?.getAudioTracks().length) return;
    try {
      // MP4 plays everywhere. WebM is the fallback for older Android browsers.
      const type = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"]
        .find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream.current, { mimeType: type, videoBitsPerSecond: 2_500_000, audioBitsPerSecond: 96_000 });
      const chunks: Blob[] = [];
      let n = 0;
      const timer = setInterval(() => {
        if (r.state !== "recording") { clearInterval(timer); return; }
        setSeconds(++n);
        if (n >= MAX_SECONDS) r.stop();
      }, 1000);
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        clearInterval(timer);
        setSeconds(null);
        setBusy(true);
        const mime = (r.mimeType || type || "video/mp4").split(";")[0];
        prepareVideo(new Blob(chunks, { type: mime }), today, true).then((p) => onDone(p, false), fail);
      };
      recorder.current = r;
      r.start();
      setSeconds(0);
    } catch { setProblem("This phone can’t record here. Pick a video from your library."); }
  };

  return (
    <div className="mx-auto flex h-full max-w-[520px] flex-col bg-ink pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(.75rem+env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-3 px-3">
        <button className="icon-btn bg-raised" onClick={onClose} aria-label="Close"><X /></button>
        <p className="truncate font-semibold">{title}</p>
        <button className="icon-btn bg-raised" onClick={() => setFront(!front)} disabled={seconds !== null} aria-label="Switch camera"><SwitchCamera size={20} /></button>
      </div>
      <div className="relative mx-3 my-3 flex min-h-0 flex-1 items-center justify-center">
        <div className="relative aspect-[4/5] max-h-full w-full overflow-hidden rounded-[32px] bg-panel">
          <video ref={view} muted playsInline autoPlay aria-label="Camera preview" className={`h-full w-full object-cover ${front ? "-scale-x-100" : ""}`} />
          {seconds !== null && <p className="absolute inset-x-0 top-4 text-center"><span className="rounded-full bg-coral px-4 py-1.5 font-bold tabular-nums text-ink">{seconds} of {MAX_SECONDS}s</span></p>}
          {problem && <p role="alert" className="absolute inset-x-5 top-1/2 -translate-y-1/2 rounded-2xl bg-ink p-4 text-center">{problem}</p>}
        </div>
      </div>
      <div className="mx-auto mb-4 flex rounded-full bg-panel p-1">
        {(["photo", "video"] as const).filter((m) => m === "photo" || canRecord).map((m) => (
          <button key={m} aria-pressed={mode === m} disabled={seconds !== null} onClick={() => setMode(m)}
            className={`min-h-11 rounded-full px-5 font-semibold capitalize ${mode === m ? "bg-white text-ink" : "text-soft"}`}>{m}</button>
        ))}
      </div>
      <div className="grid grid-cols-3 items-center justify-items-center">
        <label className="icon-btn !size-14 cursor-pointer bg-raised focus-within:outline-3 focus-within:outline-sun">
          <ImagePlus size={24} aria-hidden />
          <input type="file" accept="image/*,video/*" className="sr-only" aria-label="Pick from library" disabled={busy || seconds !== null} onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            setBusy(true);
            const day = localTime(Intl.DateTimeFormat().resolvedOptions().timeZone, new Date(file.lastModified)).day;
            await prepareFile(file, day < today ? day : today).then((p) => onDone(p, true), fail);
          }} />
        </label>
        <button onClick={mode === "photo" ? takePhoto : record} disabled={busy}
          aria-label={mode === "photo" ? "Take photo" : seconds === null ? "Start recording" : "Stop recording"}
          className="grid size-[84px] place-items-center rounded-full border-[5px] border-white">
          <span className={`block transition-all ${seconds !== null ? "size-8 rounded-lg bg-coral" : `size-[62px] rounded-full ${mode === "photo" ? "bg-sun" : "bg-coral"}`}`} />
        </button>
      </div>
    </div>
  );
}

function Compose({ p, fromLibrary, request, onRetake, onClose }: {
  p: Prepared; fromLibrary: boolean; request: CameraRequest; onRetake: () => void; onClose: () => void;
}) {
  const { store, me, today, dayOf, run } = useApp();
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [old, setOld] = useState(fromLibrary && p.takenOn < today);
  const [date, setDate] = useState(p.takenOn);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const u = URL.createObjectURL(p.media);
    const t = setTimeout(() => setUrl(u));
    return () => { clearTimeout(t); URL.revokeObjectURL(u); };
  }, [p]);
  const cls = "h-full w-full object-contain";

  return (
    <form className="mx-auto flex h-full max-w-[520px] flex-col gap-3 bg-ink px-3 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-[calc(.75rem+env(safe-area-inset-top))]"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const sent = await run(async () => {
          const id = await store.addSnap({ ...p, takenOn: date }, { caption: caption.trim(), throwback: old });
          await request.onSent?.(id);
        });
        setBusy(false);
        if (sent) onClose();
      }}>
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-[32px] bg-panel">
        {url && (p.kind === "video" ? <video src={url} className={cls} autoPlay loop muted playsInline aria-label="Your video" />
          // eslint-disable-next-line @next/next/no-img-element
          : <img src={url} alt="Your photo" className={cls} />)}
        <p className="snap-fade display absolute inset-x-0 bottom-0 p-5 pt-16 text-4xl font-extrabold tracking-tight">{countdownLabel(old ? date || today : today, dayOf(me.user_id))}</p>
      </div>
      <input className="field" aria-label="Caption" placeholder="Add a caption" maxLength={200} value={caption} onChange={(e) => setCaption(e.target.value)} />
      {fromLibrary && (
        <div className="flex min-h-12 flex-wrap items-center gap-3">
          <label className="flex min-h-11 items-center gap-2.5 font-semibold">
            <input type="checkbox" className="size-5 accent-sun" checked={old} onChange={(e) => setOld(e.target.checked)} /> This is an old one
          </label>
          {old && <input type="date" className="field !w-auto flex-1" aria-label="When it was taken" required max={today} value={date} onChange={(e) => setDate(e.target.value)} />}
        </div>
      )}
      <div className="flex gap-3">
        <button type="button" className="btn flex-1" onClick={onRetake} disabled={busy}>Retake</button>
        <button className="btn btn-sun flex-[2]" disabled={busy}>{busy ? "Sending…" : "Send to everyone"}</button>
      </div>
    </form>
  );
}
