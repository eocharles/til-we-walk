"use client";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Camera as CameraIcon, Images, Sparkles, Sunrise, Users } from "lucide-react";
import { localTime } from "@/lib/dates";
import type { Core, Snap, Store } from "@/lib/types";
import { Archive } from "./Archive";
import { Backdrop } from "./Backdrop";
import { Camera } from "./Camera";
import { AppContext, type AppState, type CameraRequest, type Tab } from "./context";
import { GroupTab } from "./GroupTab";
import { Home } from "./Home";
import { Nudge } from "./Nudge";
import { SnapView } from "./SnapView";
import { Story } from "./Story";
import { Together } from "./Together";

const PAGE = 60;
const order = (a: Snap, b: Snap) =>
  b.taken_on.localeCompare(a.taken_on) || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id);
const TABS = [["home", "Home", Sunrise], ["archive", "Archive", Images], ["together", "Together", Sparkles], ["group", "Group", Users]] as const;
const SCREENS = { home: Home, archive: Archive, together: Together, group: GroupTab };

// Popovers sit above open dialogs. Older iPhones lack them and fall back to a plain banner.
const showAbove = (el: HTMLDivElement | null) => { el?.showPopover?.(); };

export function App({ store }: { store: Store }) {
  const [core, setCore] = useState<Core | null>(null);
  const [snaps, setSnaps] = useState<Snap[]>([]);
  const [tab, setTab] = useState<Tab>("home");
  const [now, setNow] = useState(() => store.now());
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState<Snap | null>(null);
  const [camera, setCamera] = useState<CameraRequest | null>(null);
  const [story, setStory] = useState<{ title: string; snaps: Snap[] } | null>(null);

  const notify = useCallback((text: string) => setMessage(text), []);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(t);
  }, [message]);

  const refresh = useCallback(async () => {
    const [c, latest] = await Promise.all([store.loadCore(), store.listSnaps({ limit: PAGE })]);
    setCore(c);
    setNow(store.now());
    // Replace the newest page (so deletions show too) and keep older pages already scrolled to.
    const last = latest.at(-1);
    setSnaps((prev) => (latest.length < PAGE || !last ? latest : [...latest, ...prev.filter((s) => order(last, s) < 0)]));
  }, [store]);

  useEffect(() => {
    const first = setTimeout(() => refresh().catch((e) => notify(e.message)));
    const quiet = () => { if (!document.hidden) refresh().catch(() => {}); };
    const poll = setInterval(quiet, 45_000);
    document.addEventListener("visibilitychange", quiet);
    return () => { clearTimeout(first); clearInterval(poll); document.removeEventListener("visibilitychange", quiet); };
  }, [refresh, notify]);

  const run = useCallback(async (fn: () => Promise<unknown>) => {
    try { await fn(); } catch (e) { notify((e as Error).message); return false; }
    await refresh().catch(() => {});
    return true;
  }, [refresh, notify]);

  const loadMore = useCallback(async () => {
    const more = await store.listSnaps({ offset: snaps.length, limit: PAGE });
    setSnaps((prev) => [...prev.filter((s) => !more.some((m) => m.id === s.id)), ...more].sort(order));
    return more.length === PAGE;
  }, [store, snaps.length]);

  const state = useMemo<AppState | null>(() => {
    const me = core?.members.find((m) => m.user_id === store.userId);
    if (!core || !me) return null;
    const person = (id: string) => core.members.find((m) => m.user_id === id);
    const day = (id?: string) => core.ceremonies.find((c) => c.id === id)?.day;
    return {
      store, core, me, snaps, person, loadMore, run, notify,
      today: localTime(core.group.timezone, now).day,
      dayOf: (id) => day(person(id)?.ceremony_id) ?? day(me.ceremony_id)!,
      openSnap: setOpen,
      openCamera: (r = {}) => setCamera(r),
      openStory: (title, list) => setStory({ title, snaps: list }),
      goTo: (t) => { setTab(t); window.scrollTo(0, 0); },
    };
  }, [core, snaps, now, store, loadMore, run, notify]);

  if (!state) {
    return <main className="grid min-h-dvh place-items-center p-6 text-center text-soft"><p>{message || "Opening…"}</p></main>;
  }
  const Screen = SCREENS[tab];
  const pending = state.me.role === "owner" ? state.core.members.filter((m) => m.status === "pending").length : 0;

  return (
    <AppContext value={state}>
      <Backdrop />
      <div className="mx-auto min-h-dvh max-w-[520px] pb-[calc(6.5rem+env(safe-area-inset-bottom))]"><Screen /></div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-[520px] items-center justify-around rounded-t-[26px] bg-solid px-2 pb-[calc(.5rem+env(safe-area-inset-bottom))] pt-2">
        {TABS.map(([id, label, Icon], i) => (
          <Fragment key={id}>
            {i === 2 && (
              <button onClick={() => setCamera({})} aria-label="Send a snap"
                className="-mt-9 grid size-[68px] shrink-0 place-items-center rounded-full bg-sun text-ink ring-[6px] ring-ink">
                <CameraIcon size={28} />
              </button>
            )}
            <button onClick={() => { setTab(id); window.scrollTo(0, 0); }} aria-current={tab === id ? "page" : undefined}
              className={`relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${tab === id ? "text-sun" : "text-soft"}`}>
              <Icon size={22} aria-hidden />{label}
              {id === "group" && pending > 0 && (
                <span className="absolute right-1/4 top-0 grid size-5 place-items-center rounded-full bg-coral text-xs font-bold text-ink">
                  {pending}<span className="sr-only"> waiting</span>
                </span>
              )}
            </button>
          </Fragment>
        ))}
      </nav>

      <Nudge paused={!!(open || camera || story)} />
      {open && <SnapView key={open.id} snap={snaps.find((s) => s.id === open.id) ?? open} onClose={() => setOpen(null)} />}
      {story && <Story {...story} onClose={() => setStory(null)} />}
      {camera && <Camera request={camera} onClose={() => setCamera(null)} />}
      {message && (
        <div key={message} role="status" popover="manual" ref={showAbove}
          className="fixed inset-x-4 bottom-auto top-[calc(1rem+env(safe-area-inset-top))] z-50 mx-auto w-auto max-w-[480px] rounded-2xl bg-white px-4 py-3 font-medium text-ink [overflow-wrap:anywhere]">
          {message}
        </div>
      )}
    </AppContext>
  );
}
