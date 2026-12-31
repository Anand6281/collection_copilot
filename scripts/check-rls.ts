/** CI gate: every table created in a migration must also enable row-level security. */
import { readdirSync, readFileSync } from "node:fs";
const dir = "supabase/migrations";
const sql = readdirSync(dir).sort().map((f) => readFileSync(`${dir}/${f}`, "utf8")).join("\n").replace(/--.*$/gm, "").toLowerCase();
const names = (re: RegExp) => new Set([...sql.matchAll(re)].map((m) => m[1]!.replace(/"/g, "").replace(/^public\./, "")));
const secured = names(/alter table (?:only )?([\w."]+)\s+enable row level security/g);
const missing = [...names(/create table (?:if not exists )?([\w."]+)/g)].filter((t) => !secured.has(t));
if (missing.length) { console.error(`Row-level security is missing on: ${missing.join(", ")}`); process.exitCode = 1; }
else console.log(`Row-level security is on for all ${secured.size} tables`);
if (/disable row level security/.test(sql)) { console.error("A migration disables row-level security"); process.exitCode = 1; }
