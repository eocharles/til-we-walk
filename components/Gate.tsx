"use client";
import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { supabaseStore } from "@/lib/store-supabase";
import { formatDay } from "@/lib/dates";
import type { Ceremony, Store } from "@/lib/types";
import { App } from "./App";
import { useMounted } from "./context";

type Stage =
  | { name: "loading" | "signin" | "create" | "uninvited" | "removed" | "offline" }
  | { name: "join"; group: string; ceremonies: Ceremony[] }
  | { name: "pending"; who: string }
  | { name: "in"; store: Store };

const TOKEN_KEY = "daybreak-invite";
const remember = (t?: string) => {
  try {
    if (t) localStorage.setItem(TOKEN_KEY, t);
    else localStorage.removeItem(TOKEN_KEY);
  } catch { /* private browsing: the link still works from the address bar */ }
};
const recall = () => { try { return localStorage.getItem(TOKEN_KEY) ?? undefined; } catch { return undefined; } };
const timezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Decides what someone sees: sign in, join, wait for approval, or the app itself. */
export function Gate({ token }: { token?: string }) {
  const mounted = useMounted();
  if (!mounted) return null;
  if (!isSupabaseConfigured) {
    return (
      <Shell title="Daybreak isn’t connected yet">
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
    case "loading": return <Shell title="Daybreak"><p>Opening…</p></Shell>;
    case "in": return <App store={stage.store} />;
    case "signin": return <SignIn db={db} invited={Boolean(token ?? recall())} onDone={check} />;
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

function SignIn({ db, invited, onDone }: { db: SupabaseClient; invited: boolean; onDone: () => Promise<void> }) {
  const [isNew, setIsNew] = useState(invited);
  return (
    <Shell title={invited ? "You’ve been invited" : "Daybreak"}>
      <p>{invited ? "Make an account to join your friends and count down to graduation together." : "Counting down to graduation, together."}</p>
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
      <button className="min-h-11 w-full text-center font-semibold text-sun" onClick={() => setIsNew(!isNew)}>
        {isNew ? "I already have an account" : "Create an account"}
      </button>
    </Shell>
  );
}

function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-dvh flex-col justify-end overflow-hidden"
      style={{ background: "linear-gradient(#0a0e2a, #3a3878 45%, #d9786f 75%)" }}>
      <div aria-hidden className="sunrise mx-auto -mb-28 size-52 shrink-0 rounded-full bg-[#ffe2a0]" style={{ boxShadow: "0 0 100px 50px rgb(255 190 110 / .45)" }} />
      <div className="relative mx-auto w-full max-w-[520px] space-y-5 rounded-t-[32px] bg-ink px-6 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-8 text-soft">
        <h1 className="text-4xl font-bold tracking-tight text-white">{title}</h1>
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
