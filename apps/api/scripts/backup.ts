import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const sqlitePath = process.env.SQLITE_PATH ?? path.resolve(process.cwd(), "data/playforge.sqlite");

if (!fs.existsSync(sqlitePath)) {
  console.error(`Database file not found at ${sqlitePath}. Start the API once before running backup.`);
  process.exit(1);
}

const backupDir = path.resolve(path.dirname(sqlitePath), "backups");
fs.mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const targetFile = path.join(backupDir, `playforge-${stamp}.sqlite`);

const db = new DatabaseSync(sqlitePath);
const safeTarget = targetFile.replace(/'/g, "''");
db.exec(`VACUUM INTO '${safeTarget}'`);
db.close();

// Integrity check on backup copy
const verifyDb = new DatabaseSync(targetFile);
const integrity = verifyDb.prepare("PRAGMA integrity_check").get() as { integrity_check: string };
verifyDb.close();

if (integrity.integrity_check !== "ok") {
  fs.rmSync(targetFile, { force: true });
  throw new Error(`Backup integrity check failed: ${integrity.integrity_check}`);
}

const hash = crypto.createHash("sha256").update(fs.readFileSync(targetFile)).digest("hex");
fs.writeFileSync(`${targetFile}.sha256`, `${hash}  ${path.basename(targetFile)}\n`, "utf8");

console.log(JSON.stringify({ ok: true, backup: targetFile, sha256: hash }));
