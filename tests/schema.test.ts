import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const A = "00000000-0000-0000-0000-00000000000a"; // owner
const B = "00000000-0000-0000-0000-00000000000b"; // friend
const X = "00000000-0000-0000-0000-00000000000c"; // stranger

test("privacy rules", async (t) => {
  const db = new PGlite();
  // The parts of Supabase the schema relies on.
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    insert into auth.users values ('${A}'), ('${B}'), ('${X}');
  `);
  await db.exec(readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8"));

  const as = async (uid: string, sql: string, params: unknown[] = []) => {
    await db.exec(`set test.uid = '${uid}'; set role ${uid ? "authenticated" : "anon"};`);
    try {
      return (await db.query<Record<string, unknown>>(sql, params)).rows;
    } finally {
      await db.exec("reset role");
    }
  };
  const admin = async (sql: string) => (await db.query<Record<string, unknown>>(sql)).rows;
  const tables = ["groups", "group_invites", "ceremonies", "members", "snaps", "reactions",
    "replies", "bucket_items", "milestones"];

  const g = (await as(A, "select create_group('Us', 'America/Halifax', 'Owner') as g"))[0].g as string;
  const token = (await as(A, "select token from group_invites"))[0].token as string;
  const cer = (await as(A, "select id, day::text from ceremonies order by day"));
  const addSnap = (u: string, n: string, extra = "") => as(u,
    `insert into snaps (group_id, kind, media_key, thumb_key, bytes ${extra ? ", throwback, taken_on" : ""})
     values ($1, 'photo', $2, $3, 100 ${extra}) returning id, taken_on::text`,
    [g, `${g}/${u}/${n}.jpg`, `${g}/${u}/${n}-t.jpg`]);

  await t.test("only one group can exist", () =>
    assert.rejects(as(X, "select create_group('Mine', 'UTC', 'X')"), /already has its group/));

  await t.test("a pending person sees only their own row", async () => {
    await as(B, "select request_join($1, 'Friend', 'Nursing', $2, 'America/Toronto')", [token, cer[0].id]);
    assert.equal((await as(B, "select * from members")).length, 1);
    assert.equal((await as(B, "select * from snaps")).length, 0);
    await assert.rejects(addSnap(B, "early"));
    await assert.rejects(as(B, "select set_member_status($1, $2, 'approved')", [g, B]), /Only the owner/);
    await assert.rejects(as(B, "update members set status = 'approved'"), /permission denied/);
  });

  await t.test("the owner approves, and the cap holds", async () => {
    await admin("update groups set max_members = 1");
    await assert.rejects(as(A, "select set_member_status($1, $2, 'approved')", [g, B]), /full/);
    await admin("update groups set max_members = 15");
    await as(A, "select set_member_status($1, $2, 'approved')", [g, B]);
    assert.equal((await as(B, "select * from members")).length, 2);
    assert.equal((await as(B, "select * from group_invites")).length, 0);
    await assert.rejects(as(B, "update members set role = 'owner'"), /permission denied/);
  });

  let snap = "";
  await t.test("snaps: own files only, honest dates", async () => {
    const row = (await addSnap(B, "one"))[0];
    snap = row.id as string;
    const old = (await addSnap(B, "old", ", true, '2023-09-05'"))[0];
    assert.equal(old.taken_on, "2023-09-05");
    const faked = (await addSnap(B, "fake", ", false, '2020-01-01'"))[0];
    assert.notEqual(faked.taken_on, "2020-01-01");
    await assert.rejects(addSnap(B, "future", ", true, '2999-01-01'"), /future/);
    await assert.rejects(as(B, `insert into snaps (group_id, kind, media_key, thumb_key)
      values ($1, 'photo', $2, $3)`, [g, `${g}/${A}/x.jpg`, `${g}/${A}/y.jpg`]), /row-level security/);
  });

  await t.test("replies, reactions and bucket list work for members", async () => {
    await as(A, "insert into replies (snap_id, body) values ($1, 'love this')", [snap]);
    const up = `insert into reactions (snap_id, user_id, emoji) values ($1, $2, $3)
      on conflict (snap_id, user_id) do update set snap_id = excluded.snap_id, user_id = excluded.user_id, emoji = excluded.emoji`;
    await as(A, up, [snap, A, "❤️"]);
    await as(A, up, [snap, A, "🔥"]);
    assert.equal((await as(B, "select emoji from reactions"))[0].emoji, "🔥");
    await assert.rejects(as(A, up, [snap, B, "🔥"]), /row-level security/);
    await as(A, "insert into bucket_items (group_id, title) values ($1, 'Beach')", [g]);
    await as(B, "update bucket_items set done_snap_id = $1, done_at = now()", [snap]);
    await as(A, "insert into milestones (group_id, title, day) values ($1, 'Last class', '2027-04-09')", [g]);
  });

  await t.test("capsules stay sealed until the recipient's day", async () => {
    await as(A, "insert into capsules (group_id, recipient_id, body) values ($1, $2, 'secret')", [g, B]);
    await assert.rejects(as(B, "select * from capsules"), /permission denied/);
    for (const u of [A, B]) {
      const [c] = await as(u, "select * from list_capsules($1)", [g]);
      assert.equal(c.is_open, false);
      assert.equal(c.body, null);
    }
    await admin(`update ceremonies set day = current_date - 2 where id = '${cer[0].id}'`);
    assert.equal((await as(B, "select * from list_capsules($1)", [g]))[0].body, "secret");
  });

  await t.test("strangers and signed-out visitors get nothing", async () => {
    for (const table of tables) {
      assert.equal((await as(X, `select * from ${table}`)).length, 0, table);
      await assert.rejects(as("", `select * from ${table}`), /permission denied/, table);
    }
    assert.equal((await as(X, "select * from list_capsules($1)", [g])).length, 0);
    await assert.rejects(as("", "select invite_preview($1)", [token]), /permission denied/);
    await assert.rejects(as(X, "select * from notification_log"), /permission denied/);
    await assert.rejects(as(X, "insert into replies (snap_id, body) values ($1, 'hi')", [snap]), /row-level security/);
  });

  await t.test("delete your own; not other people's unless owner", async () => {
    const mine = (await addSnap(A, "owners"))[0].id;
    assert.equal((await as(B, "delete from snaps where id = $1 returning id", [mine])).length, 0);
    assert.equal((await as(A, "delete from snaps where id = $1 returning id", [snap])).length, 1);
  });

  await t.test("a removed member loses access and an old link stops working", async () => {
    await as(A, "select set_member_status($1, $2, 'removed')", [g, B]);
    assert.equal((await as(B, "select * from snaps")).length, 0);
    await as(B, "select request_join($1, 'Friend', '', $2, 'UTC')", [token, cer[0].id]);
    assert.equal((await as(B, "select status from members"))[0].status, "removed");
    await as(A, "select reset_invite($1)", [g]);
    await assert.rejects(as(X, "select request_join($1, 'X', '', $2, 'UTC')", [token, cer[0].id]), /no longer works/);
  });
});
