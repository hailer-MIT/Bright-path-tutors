import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const envText = readFileSync(new URL("../.env", import.meta.url), "utf8");
for (const line of envText.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const m = trimmed.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m) {
    let value = m[2];
    if (/^"(.*)"$/.test(value)) value = value.replace(/^"(.*)"$/, "$1");
    else if (/^'(.*)'$/.test(value)) value = value.replace(/^'(.*)'$/, "$1");
    if (!(m[1] in process.env)) process.env[m[1]] = value;
  }
}

const sql = neon(process.env["DATABASE_URL"] ?? "", { fullResults: true });

let ok = true;

const tables = [
  "bpt_support_tickets",
  "bpt_support_messages",
  "bpt_notification_deliveries",
  "bpt_lesson_requests",
  "bpt_lesson_request_events",
  "bpt_admin_notification_emails",
  "bpt_tutor_profiles",
  "bpt_tutor_profile_audit",
];

for (const t of tables) {
  try {
    const r = await sql`select count(*) as n from information_schema.tables where table_schema='public' and table_name=${t}`;
    const exists = Number(r.rows[0].n) > 0;
    console.log(`${t}: ${exists ? "EXISTS" : "MISSING"}`);
    if (!exists) ok = false;
  } catch (e) {
    console.log(`${t}: ERROR ${e.message.slice(0, 100)}`);
    ok = false;
  }
}

console.log(ok ? "\nALL 8 TABLES EXIST — safe to push" : "\nSOME TABLES MISSING — do not push yet");
