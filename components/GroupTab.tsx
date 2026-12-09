"use client";
import { useState } from "react";
import { Link2, Pencil, UserMinus } from "lucide-react";
import { daysBetween, formatDay } from "@/lib/dates";
import { PageTitle } from "./Backdrop";
import { NotifySettings } from "./PhoneSetup";
import { useApp } from "./context";
import { Avatar, Modal } from "./ui";

export function GroupTab() {
  const { core, me, store, today, run, notify } = useApp();
  const [editing, setEditing] = useState(false);
  const owner = me.role === "owner";
  const approved = core.members.filter((m) => m.status === "approved");
  const pending = core.members.filter((m) => m.status === "pending");
  const next = core.ceremonies.find((c) => c.day >= today)?.day;

  const invite = async () => {
    const url = `${location.origin}/join/${core.inviteToken}`;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: core.group.name, url });
      else { await navigator.clipboard.writeText(url); notify("Invite link copied."); }
    } catch (e) { if ((e as Error).name !== "AbortError") notify(url); }
  };

  return (
    <main className="space-y-10 px-4">
      <PageTitle title={core.group.name} />

      {owner && pending.length > 0 && (
        <section aria-labelledby="waiting">
          <h2 id="waiting" className="mb-3 text-2xl font-bold">Waiting for you</h2>
          <ul className="space-y-2">{pending.map((m) => (
            <li key={m.user_id} className="card space-y-3">
              <div className="flex items-center gap-3"><Avatar name={m.display_name} id={m.user_id} />
                <p><span className="block font-semibold">{m.display_name}</span><span className="text-soft">{m.department}</span></p></div>
              <div className="flex gap-2">
                <button className="btn flex-1" onClick={() => run(() => store.setMemberStatus(m.user_id, "removed"))}>Decline</button>
                <button className="btn btn-sun flex-1" onClick={() => run(() => store.setMemberStatus(m.user_id, "approved"))}>Approve</button>
              </div>
            </li>
          ))}</ul>
        </section>
      )}

      <section aria-labelledby="week">
        <h2 id="week" className="mb-3 text-2xl font-bold">Graduation week</h2>
        <ol className="space-y-2">{core.ceremonies.map((c) => {
          const left = daysBetween(today, c.day);
          const people = approved.filter((m) => m.ceremony_id === c.id);
          const isNext = c.day === next;
          return (
            <li key={c.id} className={`rounded-[22px] p-4 ${isNext ? "bg-sun text-ink" : "bg-panel"}`}>
              <div className="flex items-start justify-between gap-3">
                <div><p className="display text-lg font-bold">{formatDay(c.day, { weekday: "long", month: "long", day: "numeric" })}</p><p>{c.label}</p></div>
                <p className="display shrink-0 text-lg font-bold">{left > 0 ? `${left} ${left === 1 ? "day" : "days"}` : left === 0 ? "Today" : "Done"}</p>
              </div>
              {people.length > 0 && <p className="mt-2 font-medium">{people.map((m) => (m.user_id === me.user_id ? "You" : m.display_name)).join(", ")}</p>}
              {owner && <details className="mt-1"><summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-semibold underline">Change date</summary>
                <input key={c.day} type="date" aria-label={`Date for ${c.label}`} className="field !w-auto" defaultValue={c.day}
                  onBlur={(e) => { const v = e.target.value; if (v && v !== c.day) run(() => store.updateCeremony(c.id, v)); }} /></details>}
            </li>
          );
        })}</ol>
      </section>

      <section aria-labelledby="people">
        <div className="mb-3 flex items-baseline justify-between"><h2 id="people" className="text-2xl font-bold">People</h2><span className="text-soft">{approved.length} of {core.group.max_members}</span></div>
        <ul className="space-y-2">{approved.map((m) => (
          <li key={m.user_id} className="flex min-h-16 items-center gap-3 rounded-[20px] bg-panel px-3 py-2">
            <Avatar name={m.display_name} id={m.user_id} />
            <p className="min-w-0 flex-1"><span className="block truncate font-semibold">{m.display_name}{m.user_id === me.user_id && m.display_name !== "You" && " (you)"}</span>
              <span className="block truncate text-soft">{m.department}{m.role === "owner" && (m.department ? ", owner" : "Owner")}</span></p>
            {m.user_id === me.user_id && <button className="icon-btn bg-raised" aria-label="Edit your details" onClick={() => setEditing(true)}><Pencil size={17} /></button>}
            {owner && m.user_id !== me.user_id && <button className="icon-btn text-soft" aria-label={`Remove ${m.display_name}`}
              onClick={() => { if (confirm(`Remove ${m.display_name}? They lose access, and their snaps stay.`)) run(() => store.setMemberStatus(m.user_id, "removed")); }}><UserMinus size={19} /></button>}
          </li>
        ))}</ul>
      </section>

      <NotifySettings />

      {owner && (
        <section aria-labelledby="invite" className="card space-y-3">
          <h2 id="invite" className="text-2xl font-bold">Invite friends</h2>
          <p className="text-soft">Drop the link in your group chat. Nobody gets in until you approve them.</p>
          <button className="btn btn-sun w-full" onClick={invite} disabled={!core.group.invites_open}><Link2 size={19} aria-hidden /> Share invite link</button>
          <div className="flex gap-2">
            <button className="btn flex-1" onClick={() => run(() => store.setInvitesOpen(!core.group.invites_open))}>{core.group.invites_open ? "Close invites" : "Open invites"}</button>
            <button className="btn flex-1" onClick={() => { if (confirm("Make a new link? The old one stops working.")) run(() => store.resetInvite()); }}>New link</button>
          </div>
        </section>
      )}
      {store.demo ? <p className="text-soft">This is the demo. Nothing you do here is saved.</p>
        : <button className="btn w-full" onClick={() => store.signOut()}>Sign out</button>}
      {editing && <EditMe onClose={() => setEditing(false)} />}
    </main>
  );
}

function EditMe({ onClose }: { onClose: () => void }) {
  const { core, me, store, run } = useApp();
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <Modal title="Your details" onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        if (await run(() => store.updateMe({
          display_name: String(f.get("name")).trim(), department: String(f.get("department")).trim(),
          ceremony_id: String(f.get("ceremony")), timezone: here,
        }))) onClose();
      }}>
        <label className="block space-y-1.5"><span className="text-sm font-semibold">Name</span><input className="field" name="name" required maxLength={40} defaultValue={me.display_name} /></label>
        <label className="block space-y-1.5"><span className="text-sm font-semibold">Faculty</span>
          <select className="field" name="ceremony" defaultValue={me.ceremony_id}>{core.ceremonies.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
        <label className="block space-y-1.5"><span className="text-sm font-semibold">Department</span><input className="field" name="department" maxLength={60} defaultValue={me.department} /></label>
        <button className="btn btn-sun w-full">Save</button>
      </form>
    </Modal>
  );
}
