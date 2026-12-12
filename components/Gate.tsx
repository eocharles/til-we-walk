"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Camera, Images, LockKeyhole, Moon as MoonIcon } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { supabaseStore } from "@/lib/store-supabase";
import { scene } from "@/lib/store-demo";
import { daysBetween, formatDay, localTime, untilMidnight } from "@/lib/dates";
import type { Ceremony, Store } from "@/lib/types";
import { App } from "./App";
import { useMounted } from "./context";
import { Birds, Clouds, Horizon, Moon, ShootingStars, skyGradient, Stars, Sun, useSky, Wordmark } from "./Scene";

type Stage =
  | { name: "loading" | "signin" | "create" | "uninvited" | "removed" | "offline" }
  | { name: "join"; group: string; ceremonies: Ceremony[] }
  | { name: "pending"; who: string }
  | { name: "in"; store: Store };

const TOKEN_KEY = "tilwewalk-invite";
const WEEK_STARTS = "2027-05-11";
const WEEK = [
  ["Tue", "11", "Vet Med and Nursing"],
  ["Wed", "12", "Business and Engineering"],
  ["Thu", "13", "Arts, Education and Graduate Studies"],
  ["Fri", "14", "Science"],
];

const remember = (t?: string) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* private browsing: the link still works from the address bar */ }
};
const recall = () => { try { return localStorage.getItem(TOKEN_KEY) ?? undefined; } catch { return undefined; } };
const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Decides what someone sees: the landing page, join, wait for approval, or the app itself. */
export function Gate({ token }: { token?: string }) {
  const mounted = useMounted();
  if (!mounted) return null;
  if (!isSupabaseConfigured) {
    return (
      <Shell title="Not connected yet">
        <p>Add the keys from the setup guide (README.md), then restart. Until then, you can try everything with made-up people.</p>
        <a className="btn btn-sun w-full" href="/demo">Open the demo</a>
      </Shell>
    );
  }
  return <Connected linkToken={token} />;
}

function Connected({ linkToken }: { linkToken?: string }) {
  const [db] = useState<SupabaseClient>(() => createClient());
  const [stage, setStage] = useState<Stage>({ name: "loading" });
  const [token, setToken] = useState(linkToken);

  const check = useCallback(async () => {
    const decide = async (): Promise<Stage> => {
      if (linkToken) remember(linkToken);
      const { data: { session } } = await db.auth.getSession();
      if (!session) return { name: "signin" };
      const { data: rows, error } = await db.from("members").select("group_id, display_name, status").eq("user_id", session.user.id);
      if (error) return { name: "offline" };
      const me = rows[0];
      if (me?.status === "approved") {
        remember();
        return { name: "in", store: supabaseStore(db, session.user.id, me.group_id) };
      }
      if (me) return me.status === "pending" ? { name: "pending", who: me.display_name } : { name: "removed" };
      const invite = token ?? recall();
      if (invite) {
        const { data } = await db.rpc("invite_preview", { p_token: invite });
        if (data) {
          remember(invite);
          return { name: "join", group: data.name, ceremonies: data.ceremonies };
        }
      }
      const { data: exists, error: e2 } = await db.rpc("group_exists");
      return { name: e2 ? "offline" : exists ? "uninvited" : "create" };
    };
    const next = await decide().catch((): Stage => ({ name: "offline" }));
    setStage((prev) => (prev.name === "in" && next.name === "in" ? prev : next));
  }, [db, token, linkToken]);

  useEffect(() => {
    const first = setTimeout(check);
    const { data } = db.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setStage({ name: "signin" });
    });
    return () => { clearTimeout(first); data.subscription.unsubscribe(); };
  }, [check, db]);

  // While waiting for approval, look again every 20 seconds.
  useEffect(() => {
    if (stage.name !== "pending") return;
    const t = setInterval(check, 20_000);
    return () => clearInterval(t);
  }, [stage.name, check]);

  const signOut = <button className="btn w-full" onClick={() => db.auth.signOut({ scope: "local" })}>Sign out</button>;

  switch (stage.name) {
    case "loading": return <Shell title="One moment"><p>Opening…</p></Shell>;
    case "in": return <App store={stage.store} />;
    case "signin": return <Landing db={db} invited={Boolean(token ?? recall())} onDone={check} />;
    case "offline": return (
      <Shell title="Can’t connect">
        <p>Check your internet, then try again.</p>
        <button className="btn btn-sun w-full" onClick={check}>Try again</button>
      </Shell>
    );
    case "removed": return (
      <Shell title="You’re not in this group">
        <p>The owner declined or removed this account. Message them if that’s a mistake.</p>{signOut}
      </Shell>
    );
    case "pending": return (
      <Shell title={`Almost in, ${stage.who}`}>
        <p>The owner has to approve you. This page updates on its own, so you can leave it open.</p>{signOut}
      </Shell>
    );
    case "uninvited": return (
      <Shell title="You need an invite">
        <p>Paste the invite link from your group chat.</p>
        <Form action="Continue" onSubmit={async (f) => {
          const t = String(f.get("link")).trim().replace(/\/+$/, "").split("/").pop() ?? "";
          const { data } = await db.rpc("invite_preview", { p_token: t });
          if (!data) throw new Error("That invite link doesn’t work. Ask for a new one.");
          setToken(t);
          setStage({ name: "join", group: data.name, ceremonies: data.ceremonies });
        }}>
          <Field label="Invite link" name="link" />
        </Form>
        {signOut}
      </Shell>
    );
    case "create": return (
      <Shell title="Start your group">
        <p>You’re first, so you’ll be the owner. You approve everyone who joins.</p>
        <Form action="Create group" onSubmit={async (f) => {
          const { error } = await db.rpc("create_group", {
            p_name: String(f.get("group")), p_timezone: timezone(), p_display_name: String(f.get("name")),
          });
          if (error) throw new Error(error.message);
          await check();
        }}>
          <Field label="Group name" name="group" maxLength={60} />
          <Field label="Your name" name="name" maxLength={40} autoComplete="given-name" />
        </Form>
        {signOut}
      </Shell>
    );
    case "join": return (
      <Shell title={`Join ${stage.group}`}>
        <Form action="Ask to join" onSubmit={async (f) => {
          const { error } = await db.rpc("request_join", {
            p_token: token ?? recall(), p_display_name: String(f.get("name")), p_department: String(f.get("department")),
            p_ceremony: String(f.get("ceremony")), p_timezone: timezone(),
          });
          if (error) throw new Error(error.message);
          await check();
        }}>
          <Field label="Your name" name="name" maxLength={40} autoComplete="given-name" />
          <label className="block space-y-1.5"><span className="text-sm font-semibold">Your faculty</span>
            <select className="field" name="ceremony" required defaultValue="">
              <option value="" disabled>Choose one</option>
              {stage.ceremonies.map((c) => <option key={c.id} value={c.id}>{c.label}, {formatDay(c.day)}</option>)}
            </select>
          </label>
          <Field label="Your department" name="department" maxLength={60} placeholder="Computer Science" />
        </Form>
        {signOut}
      </Shell>
    );
  }
}

/** The sky over campus, as it looks right now where you are. */
function Scenery({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const s = useSky();
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ background: skyGradient(s) }}>
      <Stars opacity={s.night} />
      {s.night > 0.5 && <ShootingStars />}
      <Moon opacity={s.night} className="right-6 top-[calc(5rem+env(safe-area-inset-top))] size-12" />
      <Sun s={s} lift={150} />
      <Clouds s={s} className="bottom-[110px]" />
      <Birds s={s} />
      {children}
      <Horizon s={s} className="absolute inset-x-0 -bottom-px block h-[130px] w-full" />
    </div>
  );
}

function Landing({ db, invited, onDone }: { db: SupabaseClient; invited: boolean; onDone: () => Promise<void> }) {
  const [isNew, setIsNew] = useState(invited);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const today = localTime(timezone(), now).day;
  const toWeek = daysBetween(today, WEEK_STARTS);
  const [h, m, s] = untilMidnight(timezone(), now).split(":");
  const start = (asNew: boolean) => {
    setIsNew(asNew);
    document.getElementById("start")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <main className="bg-ink">
      <Scenery className="flex min-h-[100svh] flex-col">
        <div className="relative z-10 mx-auto flex w-full max-w-[560px] flex-1 flex-col px-6 pb-[150px] pt-[calc(1.25rem+env(safe-area-inset-top))]">
          <Wordmark />
          <div className="my-auto pt-10">
            <p className="inline-flex rounded-full bg-white/12 px-3.5 py-1.5 text-sm font-semibold ring-1 ring-white/20 backdrop-blur">
              {invited ? "You’ve been invited" : "Class of 2027"}
            </p>
            <h1 className="mt-4 text-[clamp(3.4rem,17vw,5.6rem)] font-extrabold leading-[.86] tracking-[-.045em]">
              Count down <span className="text-sun">together.</span>
            </h1>
            <p className="mt-4 max-w-[26rem] text-lg text-white/90">
              A private countdown for you and your friends. Snap the last months, keep every moment, and walk the stage together.
            </p>

            {toWeek > 0 ? (
              <div className="mt-7" role="timer" aria-label={`${toWeek - 1} days until graduation week`}>
                <div className="grid max-w-[24rem] grid-cols-4 gap-2">
                  {[[String(toWeek - 1), "days"], [h, "hours"], [m, "min"], [s, "sec"]].map(([v, label]) => (
                    <div key={label} className="rounded-2xl bg-ink/55 px-2 py-3 text-center ring-1 ring-white/15 backdrop-blur">
                      <span className="display block text-3xl font-extrabold tabular-nums leading-none">{v}</span>
                      <span className="mt-1 block text-xs font-semibold uppercase tracking-wider text-soft">{label}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-sm text-white/80">until graduation week, May 11 to 14, 2027</p>
              </div>
            ) : <p className="display mt-7 text-3xl font-bold text-sun">It’s graduation week.</p>}

            <div className="mt-7 flex flex-wrap gap-3">
              <button className="btn btn-sun px-6" onClick={() => start(true)}>{invited ? "Join your friends" : "Create an account"}</button>
              <button className="btn bg-white/12 px-6 ring-1 ring-white/25 backdrop-blur" onClick={() => start(false)}>Sign in</button>
            </div>
          </div>
        </div>
      </Scenery>

      <section className="mx-auto max-w-[560px] px-6 pt-8" aria-labelledby="how">
        <h2 id="how" className="text-3xl font-extrabold tracking-tight">The last months, kept.</h2>
        <div className="relative mx-auto mt-8 h-80 max-w-[340px]" aria-hidden>
          {[[-8, "left-0 top-6", "149 days to go", 0], [5, "right-0 top-0", "62 days to go", 1], [-2, "left-1/2 top-24 -translate-x-1/2", "Graduation day", 4]].map(([tilt, pos, label, art]) => (
            <figure key={String(label)} className={`absolute w-[46%] rounded-[6px] bg-[#fdf8ef] p-2 pb-3 shadow-[0_14px_40px_rgb(0_0_0/.45)] ${pos}`}
              style={{ rotate: `${tilt}deg` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={scene(Number(art))} alt="" className="aspect-[4/5] w-full rounded-[3px] object-cover" />
              <figcaption className="hand mt-1.5 text-lg leading-none text-ink">{label}</figcaption>
            </figure>
          ))}
        </div>
        <ul className="mt-10 grid grid-cols-2 gap-3">
          {[
            [Camera, "Snaps with the countdown", "Every photo and video says how many days were left."],
            [Images, "Nothing disappears", "A shared archive of the whole year, ready to download."],
            [LockKeyhole, "Time capsules", "Letters that open on your graduation day, not before."],
            [MoonIcon, "One gentle nudge", "8:30pm your time, only if you haven’t sent anything."],
          ].map(([Icon, title, text]) => {
            const I = Icon as typeof Camera;
            return (
              <li key={String(title)} className="rounded-[22px] bg-panel p-4 ring-1 ring-white/8">
                <span className="grid size-10 place-items-center rounded-full bg-sun text-ink"><I size={20} aria-hidden /></span>
                <h3 className="mt-3 font-bold leading-snug">{String(title)}</h3>
                <p className="mt-1 text-sm text-soft">{String(text)}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mx-auto max-w-[560px] px-6 pt-12" aria-labelledby="week">
        <h2 id="week" className="text-3xl font-extrabold tracking-tight">One week, four big days.</h2>
        <p className="mt-2 text-soft">Everyone counts down to their own ceremony, together in one group.</p>
        <ol className="mt-5 grid grid-cols-4 gap-2">
          {WEEK.map(([day, date, who], i) => (
            <li key={day} className={`rounded-[20px] p-3 ${i === 3 ? "bg-sun text-ink" : "bg-panel ring-1 ring-white/8"}`}>
              <span className="block text-xs font-bold uppercase tracking-wider opacity-75">{day}</span>
              <span className="display block text-3xl font-extrabold">{date}</span>
              <span className="mt-1 block text-xs font-semibold leading-tight">{who}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="start" className="mx-auto max-w-[560px] scroll-mt-6 px-6 pb-[calc(3rem+env(safe-area-inset-bottom))] pt-12">
        <div className="rounded-[28px] bg-panel p-6 ring-1 ring-white/10">
          <h2 className="text-3xl font-extrabold tracking-tight">{isNew ? "Make your account" : "Welcome back"}</h2>
          <p className="mt-1 text-soft">{isNew ? "Then you’ll pick your faculty and join the group." : "Sign in to see what everyone’s been up to."}</p>
          <div className="mt-5">
            <Form key={String(isNew)} action={isNew ? "Create account" : "Sign in"} onSubmit={async (f) => {
              const creds = { email: String(f.get("email")).trim(), password: String(f.get("password")) };
              const { data, error } = isNew ? await db.auth.signUp(creds) : await db.auth.signInWithPassword(creds);
              if (error) throw new Error(error.message);
              if (!data.session) throw new Error("Check your email to confirm your account, then sign in.");
              await onDone();
            }}>
              <Field label="Email" name="email" type="email" autoComplete="email" />
              <Field label="Password" name="password" type="password" minLength={8} autoComplete={isNew ? "new-password" : "current-password"} />
            </Form>
          </div>
          <button className="mt-2 min-h-11 w-full text-center font-semibold text-sun" onClick={() => setIsNew(!isNew)}>
            {isNew ? "I already have an account" : "Create an account"}
          </button>
          {!isNew && (
            <details className="mt-1 text-center text-sm text-soft">
              <summary className="mx-auto flex min-h-11 w-fit cursor-pointer items-center font-semibold">Forgot your password?</summary>
              <p className="mt-1 text-left">No problem. Ask the group’s owner for a reset link: they can make one in the app from Group, then the key next to your name. Open it, choose a new password, and you’re back in.</p>
            </details>
          )}
        </div>
        <p className="mt-6 text-center text-sm text-soft">Private and invite-only. Nobody sees anything until the group’s owner approves them.</p>
      </section>
    </main>
  );
}

/** Opened from the one-time link the owner sends. Sets a new password, then signs you in. */
export function ResetPassword() {
  const mounted = useMounted();
  const [db] = useState<SupabaseClient>(() => createClient());
  const [code, setCode] = useState(() => (typeof location === "undefined" ? "" : location.hash.slice(1)));
  // Take the code out of the address bar, so it isn't left in history or shared by accident.
  // Also catch a new link opened while this page is already showing.
  useEffect(() => {
    const take = () => {
      if (!location.hash) return;
      setCode(location.hash.slice(1));
      history.replaceState(null, "", location.pathname);
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, []);
  if (!mounted) return null;
  if (!code) {
    return (
      <Shell title="Forgot your password?">
        <p>Ask the group’s owner for a reset link. They can make one in the app: Group, then the key next to your name.</p>
        <Link className="btn w-full" href="/">Back to sign in</Link>
      </Shell>
    );
  }
  return (
    <Shell title="Choose a new password">
      <p>Pick something you’ll remember. This link works once.</p>
      <Form action="Save and sign in" onSubmit={async (f) => {
        const password = String(f.get("password"));
        if (password !== String(f.get("again"))) throw new Error("Those two passwords don’t match.");
        const { error: linkError } = await db.auth.verifyOtp({ token_hash: code, type: "recovery" });
        if (linkError) throw new Error("This link has expired or was already used. Ask the owner for a new one.");
        const { error } = await db.auth.updateUser({ password });
        if (error) throw new Error(error.message);
        location.replace("/");
      }}>
        <Field label="New password" name="password" type="password" minLength={8} autoComplete="new-password" />
        <Field label="Type it again" name="again" type="password" minLength={8} autoComplete="new-password" />
      </Form>
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-ink">
      <Scenery className="min-h-[42dvh] flex-1">
        <div className="relative z-10 mx-auto max-w-[560px] px-6 pt-[calc(1.25rem+env(safe-area-inset-top))]"><Wordmark /></div>
      </Scenery>
      <div className="relative mx-auto w-full max-w-[560px] space-y-5 px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-4 text-soft">
        <h1 className="text-4xl font-extrabold tracking-tight text-white">{title}</h1>
        {children}
      </div>
    </main>
  );
}

function Form({ action, onSubmit, children }: { action: string; onSubmit: (f: FormData) => Promise<void>; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <form className="space-y-4 text-white" onSubmit={async (e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      setBusy(true);
      setError("");
      try { await onSubmit(data); } catch (err) { setError((err as Error).message); } finally { setBusy(false); }
    }}>
      {children}
      {error && <p role="alert" className="font-medium text-coral">{error}</p>}
      <button className="btn btn-sun w-full" disabled={busy}>{action}</button>
    </form>
  );
}

function Field({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="block space-y-1.5"><span className="text-sm font-semibold">{label}</span><input required className="field" {...props} /></label>;
}
