import { DatabaseSync, backup } from "node:sqlite";
import {
  mkdirSync,
  readdirSync,
  unlinkSync,
  copyFileSync,
  chmodSync,
} from "node:fs";
import { resolve } from "node:path";
const dir = process.env.DATA_DIR || "/var/lib/work-calendar",
  destination = resolve(dir, "backups");
mkdirSync(destination, { recursive: true, mode: 0o700 });
const file = resolve(
  destination,
  "calendar-" + new Date().toISOString().slice(0, 10) + ".sqlite",
);
const db = new DatabaseSync(resolve(dir, "calendar.sqlite"));
await backup(db, file);
db.close();
chmodSync(file, 0o600);
copyFileSync(resolve(dir, "vapid.json"), resolve(destination, "vapid.json"));
chmodSync(resolve(destination, "vapid.json"), 0o600);
const files = readdirSync(destination)
  .filter((f) => /^calendar-\d{4}-\d{2}-\d{2}\.sqlite$/.test(f))
  .sort();
for (const old of files.slice(0, -14)) unlinkSync(resolve(destination, old));
console.log("Calendar backup completed");
