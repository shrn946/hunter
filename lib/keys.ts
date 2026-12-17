// API keys you add on the Settings page, on this computer or the live site. They are kept encrypted in the
// database both share (locked with AUTH_SECRET), so a key added in one place works in the other. A key from
// raw/keys.json or the environment is used only when none is saved there.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";

export const KEYS = {
  ANTHROPIC_API_KEY: { label: "Claude API key", help: "Used only while “Use the Claude API” is on, to write emails and build demos." },
  TINYFISH_API_KEY: { label: "TinyFish API key", help: "Reads websites that block downloads, and searches the web for leads." },
  SERPAPI_API_KEY: { label: "SerpApi key", help: "Searches Google Maps for leads. Each 20 results use one search from your SerpApi allowance." },
} as const;
export type KeyName = keyof typeof KEYS;

const names = Object.keys(KEYS) as KeyName[];
const row = (name: KeyName) => `apikey:${name}`;
const state = globalThis as unknown as { apiKeys?: Partial<Record<KeyName, string>> };

function secret() {
  if (!process.env.AUTH_SECRET) throw new Error("AUTH_SECRET is missing.");
  return createHash("sha256").update(`api-keys:${process.env.AUTH_SECRET}`).digest();
}

function lock(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret(), iv);
  const data = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}

/** Empty when it was locked with a different AUTH_SECRET. */
function unlock(value: string) {
  try {
    const raw = Buffer.from(value, "base64");
    const decipher = createDecipheriv("aes-256-gcm", secret(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

const file = () => process.env.KEYS_FILE || path.join(process.cwd(), "raw", "keys.json");

function local(): Partial<Record<KeyName, string>> {
  try {
    return JSON.parse(readFileSync(file(), "utf8"));
  } catch {
    return {};
  }
}

/** Reads the saved keys from the database. Call before getKey. */
export async function loadKeys(db: PrismaClient) {
  const rows = await db.setting.findMany({ where: { key: { in: names.map(row) } } });
  state.apiKeys = Object.fromEntries(rows.map((r) => [r.key.slice("apikey:".length), unlock(r.value)]));
}

export const getKey = (name: KeyName) => state.apiKeys?.[name] || local()[name] || process.env[name] || "";

export async function setKey(db: PrismaClient, name: KeyName, value: string) {
  const key = row(name);
  if (value) await db.setting.upsert({ where: { key }, create: { key, value: lock(value) }, update: { value: lock(value) } });
  else {
    await db.setting.deleteMany({ where: { key } });
    // A removed key must not come back from the file on this computer.
    const all = local();
    if (all[name] && existsSync(file())) {
      delete all[name];
      writeFileSync(file(), JSON.stringify(all, null, 2), { mode: 0o600 });
    }
  }
  await loadKeys(db);
}

/** What the page may show: never the key itself. */
export function keyStatus() {
  const file = local();
  return names.map((name) => {
    const inDb = state.apiKeys?.[name];
    const value = getKey(name);
    return { name, ...KEYS[name], saved: !!(inDb || file[name]), hint: value ? `ends in ${value.slice(-4)}` : "", source: inDb ? "saved in Settings" : file[name] ? "saved on this computer" : value ? "from the server or .env" : "" };
  });
}
