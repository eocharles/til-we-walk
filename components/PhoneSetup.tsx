"use client";
import { useEffect, useState } from "react";
import { Bell, Share } from "lucide-react";
import { useApp } from "./context";

type InstallEvent = Event & { prompt: () => Promise<void> };
const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const standalone = () => matchMedia("(display-mode: standalone)").matches || Boolean((navigator as { standalone?: boolean }).standalone);
const toBytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Walks each person through adding the app to their home screen, then turning on reminders. */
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
          <p className="text-soft">In Safari, tap <Share size={18} className="inline -translate-y-0.5 text-white" aria-label="Share" />, then “Add to Home Screen”. Open it from there and sign in once more. Reminders only work that way on iPhone.</p>
        ) : install ? (
          <button className="btn btn-sun" onClick={() => install.prompt()}>Add to home screen</button>
        ) : <p className="text-soft">Open your browser’s menu and tap “Add to Home screen” or “Install app”.</p>}
      </section>
    );
  }
  if (permission !== "default" || !VAPID || store.demo) return null;
  return (
    <section className="card space-y-3">
      <h2 className="text-xl font-bold">Get one gentle reminder</h2>
      <p className="text-soft">At 8:30pm your time, only if you haven’t sent anything that day. Plus the Sunday recap.</p>
      <button className="btn btn-sun" onClick={async () => {
        const answer = await Notification.requestPermission();
        setPermission(answer);
        if (answer === "granted" && await run(() => subscribe(store.savePush))) notify("Reminders are on.");
      }}><Bell size={19} aria-hidden /> Turn on reminders</button>
    </section>
  );
}

async function subscribe(save: (s: PushSubscriptionJSON) => Promise<void>) {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription()
    ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(VAPID!) });
  await save(sub.toJSON());
}
