"use client";
import { useEffect, useState } from "react";
import type { Member } from "@/lib/types";
import { Bell, Share } from "lucide-react";
import { useApp } from "./context";

type InstallEvent = Event & { prompt: () => Promise<void> };
const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const standalone = () => matchMedia("(display-mode: standalone)").matches || Boolean((navigator as { standalone?: boolean }).standalone);
const toBytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Walks each person through adding the app to their home screen, then turning on notifications. */
export function PhoneSetup() {
  const { store, me, run, notify } = useApp();
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [installed] = useState(standalone);
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : "denied"));
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const phone = ios || /Android/.test(navigator.userAgent);

  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); setInstall(e as InstallEvent); };
    window.addEventListener("beforeinstallprompt", keep);
    return () => window.removeEventListener("beforeinstallprompt", keep);
  }, []);

  // Keep this phone's reminder address and timezone current, for people who travel.
  useEffect(() => {
    if (store.demo) return;
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (here !== me.timezone) store.updateMe({ timezone: here }).catch(() => {});
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then(async () => {
      if (VAPID && "Notification" in window && Notification.permission === "granted") await subscribe(store.savePush);
    }).catch(() => {});
  }, [store, me.timezone]);

  if (!phone) return null;
  if (!installed) {
    return (
      <section className="card space-y-3">
        <h2 className="text-xl font-bold">Put Til We Walk on your home screen</h2>
        {ios ? (
          <p className="text-soft">In Safari, tap <Share size={18} className="inline -translate-y-0.5 text-white" aria-label="Share" />, then “Add to Home Screen”. Open it from there and sign in once more. Notifications only work that way on iPhone.</p>
        ) : install ? (
          <button className="btn btn-sun" onClick={() => install.prompt()}>Add to home screen</button>
        ) : <p className="text-soft">Open your browser’s menu and tap “Add to Home screen” or “Install app”.</p>}
      </section>
    );
  }
  if (permission !== "default" || !VAPID || store.demo) return null;
  return (
    <section className="card space-y-3">
      <h2 className="text-xl font-bold">Don’t miss a thing</h2>
      <p className="text-soft">Know when friends post, reply or react, plus one nudge at 8:30pm if you haven’t sent anything that day. Choose how much in the Group tab.</p>
      <button className="btn btn-sun" onClick={async () => {
        const answer = await Notification.requestPermission();
        setPermission(answer);
        if (answer === "granted" && await run(() => subscribe(store.savePush))) notify("Notifications are on.");
      }}><Bell size={19} aria-hidden /> Turn on notifications</button>
    </section>
  );
}

async function subscribe(save: (s: PushSubscriptionJSON) => Promise<void>) {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription()
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(VAPID!) });
  await save(sub.toJSON());
}

const LEVELS: { value: Member["notify"]; label: string; hint: string }[] = [
  { value: "all", label: "Everything", hint: "Every snap, reply, reaction, bucket list idea and new friend." },
  { value: "mine", label: "Snaps and me", hint: "New snaps, plus replies, reactions and capsules for you." },
  { value: "off", label: "Off", hint: "Nothing, except the 8:30pm nudge." },
];

/** The notification setting in the Group tab, and a way to turn them on for this phone. */
export function NotifySettings() {
  const { store, me, run, notify } = useApp();
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : "unsupported"));
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const phoneState = store.demo ? null
    : permission === "unsupported" || !VAPID ? (ios && !standalone()
      ? "To get notifications on iPhone, add the app to your home screen from Safari and open it from there."
      : "This browser can’t show notifications.")
    : permission === "denied" ? "Notifications are blocked for this app. Turn them on in your phone’s Settings."
    : null;

  return (
    <section aria-labelledby="notifications" className="card space-y-3">
      <h2 id="notifications" className="text-2xl font-bold">Notifications</h2>
      <div role="radiogroup" aria-labelledby="notifications" className="space-y-2">
        {LEVELS.map((l) => {
          const on = me.notify === l.value;
          return (
            <button key={l.value} role="radio" aria-checked={on} onClick={() => { if (!on) run(() => store.updateMe({ notify: l.value })); }}
              className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left ring-1 transition ${on ? "bg-sun text-ink ring-sun" : "bg-raised/60 ring-white/10"}`}>
              <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full ring-2 ${on ? "ring-ink" : "ring-soft"}`}>
                {on && <span className="size-2.5 rounded-full bg-ink" />}
              </span>
              <span className="min-w-0"><span className="block font-semibold">{l.label}</span>
                <span className={`block text-sm ${on ? "text-ink/75" : "text-soft"}`}>{l.hint}</span></span>
            </button>
          );
        })}
      </div>
      {phoneState ? <p className="text-sm text-soft">{phoneState}</p>
        : permission === "default" && !store.demo && (
          <button className="btn btn-sun w-full" onClick={async () => {
            const answer = await Notification.requestPermission();
            setPermission(answer);
            if (answer === "granted" && await run(() => subscribe(store.savePush))) notify("Notifications are on for this phone.");
          }}><Bell size={19} aria-hidden /> Turn on for this phone</button>
        )}
    </section>
  );
}
