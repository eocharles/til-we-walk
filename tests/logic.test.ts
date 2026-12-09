import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, countdownLabel, daysBetween, localTime, untilMidnight, weekStart } from "../lib/dates.ts";
import { dueNotices } from "../lib/reminders.ts";
import { pickHighlights } from "../lib/highlights.ts";
import { signUpload } from "../lib/s3.ts";
import type { Snap } from "../lib/types.ts";

test("counts calendar days, across clock changes", () => {
  assert.equal(daysBetween("2026-12-03", "2027-05-14"), 162);
  assert.equal(addDays("2027-05-14", -100), "2027-02-03");
  assert.equal(countdownLabel("2027-05-13", "2027-05-14"), "1 day to go");
  assert.equal(countdownLabel("2027-05-14", "2027-05-14"), "Graduation day");
  assert.equal(weekStart("2026-12-06"), "2026-11-30");
  assert.equal(weekStart("2026-11-30"), "2026-11-30");
  assert.equal(localTime("America/Halifax", new Date("2026-12-04T03:30:00Z")).day, "2026-12-03");
  assert.equal(untilMidnight("America/Halifax", new Date("2026-12-04T03:30:00Z")), "00:30:00");
});

const person = (user_id: string, timezone: string, snapTimes: string[] = []) =>
  ({ user_id, timezone, ceremonyDay: "2027-05-14", snapTimes });

test("reminds at 8:30pm in each person's own timezone, only if they sent nothing", () => {
  const at = (iso: string, people: ReturnType<typeof person>[]) =>
    dueNotices(people, "America/Halifax", false, new Date(iso)).map((n) => n.user_id);
  const all = [person("hfx", "America/Halifax"), person("la", "America/Los_Angeles"), person("del", "Asia/Kolkata")];
  assert.deepEqual(at("2026-12-04T00:30:00Z", all), ["hfx"]);
  assert.deepEqual(at("2026-12-04T04:30:00Z", all), ["la"]);
  assert.deepEqual(at("2026-12-04T15:00:00Z", all), ["del"]);
  assert.deepEqual(at("2026-12-04T00:00:00Z", all), []);
  assert.deepEqual(at("2026-12-04T00:30:00Z", [person("x", "America/Halifax", ["2026-12-03T15:00:00Z"])]), []);
  // Yesterday's snap does not count for today.
  assert.deepEqual(at("2026-12-04T00:30:00Z", [person("x", "America/Halifax", ["2026-12-03T02:00:00Z"])]), ["x"]);
  assert.deepEqual(at("2027-05-15T23:30:00Z", all), []);
});

test("recap goes out Sunday 7pm group time, and only if there is something in it", () => {
  const sunday = new Date("2026-12-06T23:00:00Z");
  assert.equal(dueNotices([person("a", "Asia/Tokyo")], "America/Halifax", true, sunday)[0].kind, "recap");
  assert.equal(dueNotices([person("a", "Asia/Tokyo")], "America/Halifax", false, sunday).length, 0);
});

test("highlights include everyone who posted", () => {
  const snap = (id: string, user_id: string, loves: number) => ({
    id, user_id, taken_on: "2026-12-01", created_at: id, replies: [],
    reactions: Array(loves).fill({ user_id: "z", emoji: "x" }),
  }) as unknown as Snap;
  const picks = pickHighlights([snap("1", "a", 9), snap("2", "a", 8), snap("3", "a", 7), snap("4", "b", 0)], 3);
  assert.deepEqual(picks.map((s) => s.id), ["1", "2", "4"]);
});

test("upload links lock the file type and size", async () => {
  Object.assign(process.env, { S3_ENDPOINT: "https://x.example", S3_BUCKET: "b", S3_ACCESS_KEY_ID: "k", S3_SECRET_ACCESS_KEY: "s" });
  const url = new URL(await signUpload("g/u/f.jpg", "image/jpeg", 123));
  const headers = url.searchParams.get("X-Amz-SignedHeaders") ?? "";
  assert.match(headers, /content-length/);
  assert.match(headers, /content-type/);
});

test("the sky follows the clock", async () => {
  const { skyAt } = await import("../lib/sky.ts");
  assert.equal(skyAt(2).night, 1);
  assert.equal(skyAt(2).sun, 0);
  assert.equal(skyAt(12).sun, 1);
  assert.equal(skyAt(12).night, 0);
  assert.ok(skyAt(7).sun > 0 && skyAt(7).sun < 1, "the sun is coming up at 7am");
  assert.ok(skyAt(18.5).low[0] > 240, "sunset glows orange");
  assert.deepEqual(skyAt(24), skyAt(0));
  assert.deepEqual(skyAt(-1), skyAt(23));
});

test("notes suit the time of day and never say 1 days", async () => {
  const { NOTES, periodOf, pickNote } = await import("../lib/nudges.ts");
  assert.equal(periodOf(4.9), "night");
  assert.equal(periodOf(5), "morning");
  assert.equal(periodOf(11), "afternoon");
  assert.equal(periodOf(17), "evening");
  assert.equal(periodOf(21), "night");
  assert.equal(pickNote(23, { name: "Ife", days: 30 }, () => 0), NOTES.night[0]);
  for (let i = 0; i < 40; i++) {
    const note = pickNote(8, { name: "Ife", days: 1 }, () => i / 40);
    assert.ok(!/\{|1 days/.test(note), note);
  }
  assert.match(pickNote(8, { name: "Ife", days: 30 }, () => 0), /Ife/);
});

test("activity notifications go to the right people", async () => {
  const { pushesFor } = await import("../lib/activity.ts");
  const p = (user_id: string, notify: "all" | "mine" | "off", role = "member", status = "approved") =>
    ({ user_id, display_name: user_id.toUpperCase(), role, status, notify });
  const people = [p("me", "all", "owner"), p("ali", "all"), p("bo", "mine"), p("cy", "off"), p("new", "all", "member", "pending")];
  const go = (table: string, record: Record<string, unknown>, actor: string | null, extra: object = {}, owner?: string) =>
    pushesFor({ table, op: "INSERT", actor, record, old: null, ...extra }, people, owner)
      .map((x) => [x.to.join(","), x.title]);

  assert.deepEqual(go("snaps", { id: "s", user_id: "ali", caption: "hi" }, "ali"), [["me,bo", "ALI sent a snap 📸"]]);
  assert.deepEqual(go("replies", { snap_id: "s", body: "lol" }, "me", {}, "bo"),
    [["bo", "ME replied to your snap 💬"], ["ali", "ME on BO’s snap 💬"]]);
  assert.deepEqual(go("reactions", { snap_id: "s", emoji: "🔥" }, "bo", {}, "bo"), [["me,ali", "BO reacted 🔥 to their own snap"]]);
  assert.deepEqual(go("members", { user_id: "new", display_name: "Nia", status: "pending" }, "new"),
    [["me", "Someone wants in 👀"]]);
  assert.deepEqual(go("members", { user_id: "new", display_name: "Nia", status: "approved" }, "me", { op: "UPDATE", old: { status: "pending" } }),
    [["new", "You’re in! 🎉"], ["ali", "Nia joined 👋"]]);
  assert.deepEqual(go("capsules", { id: "c", recipient_id: "cy" }, "me"), [], "cy turned everything off");
  assert.deepEqual(go("capsules", { id: "c", recipient_id: "bo" }, "me"), [["bo", "ME sealed a time capsule for you 💌"]]);
  assert.deepEqual(go("bucket_items", { id: "b", title: "Beach", done_at: "now" }, "ali", { op: "UPDATE", old: { done_at: null } }),
    [["me", "Ticked off the bucket list ✅"]]);
  assert.deepEqual(go("bucket_items", { id: "b", title: "Beach", done_at: "now" }, "ali", { op: "UPDATE", old: { done_at: "before" } }), []);
});
