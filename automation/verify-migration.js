import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
const require = createRequire(
  resolve(process.env.PGLITE_PREFIX || ".", "package.json"),
);
const { PGlite } = require("@electric-sql/pglite");
const db = new PGlite();
try {
  await db.exec(`create schema auth;
 create role anon; create role authenticated;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 grant usage on schema auth to authenticated;
 insert into auth.users values('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');`);
  await db.exec(
    await readFile(
      new URL(
        "../supabase/migrations/202612290001_workspace_versions.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const first = "00000000-0000-0000-0000-000000000001";
  const second = "00000000-0000-0000-0000-000000000002";
  const signIn = async (id) => {
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
  };
  const put =
    "insert into public.workspace_versions(revision,payload) values(1,'{\"version\":1}')";
  await signIn(first);
  await db.exec(put);
  await assert.rejects(db.exec(put), (e) => e.code === "23505");
  await assert.rejects(
    db.exec("delete from public.workspace_versions"),
    (e) => e.code === "42501",
  );
  await signIn(second);
  assert.equal(
    (await db.query("select * from public.workspace_versions")).rows.length,
    0,
  );
  await assert.rejects(
    db.query(
      "insert into public.workspace_versions(owner,revision,payload) values($1,2,$2)",
      [first, '{"version":1}'],
    ),
    (e) => e.code === "42501",
  );
  await db.exec(put);
  await db.exec(
    "insert into public.automation_events(event_key,status) values('today','reserved')",
  );
  await db.exec(
    "update public.automation_events set status='delivered' where event_key='today'",
  );
  await signIn(first);
  assert.equal(
    (await db.query("select * from public.automation_events")).rows.length,
    0,
  );
  assert.equal(
    (await db.query("select * from public.workspace_versions")).rows[0].owner,
    first,
  );
  await db.exec("reset role; set role anon");
  await assert.rejects(
    db.exec("select * from public.workspace_versions"),
    (e) => e.code === "42501",
  );
  console.log(
    "PostgreSQL migration, version uniqueness, history immutability, anonymous denial and two-user RLS isolation verified.",
  );
} finally {
  await db.close();
}
