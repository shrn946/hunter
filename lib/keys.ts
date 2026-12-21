// API keys you add on the Settings page, on this computer or the live site. They are kept encrypted in the
// database both share (locked with AUTH_SECRET). Environment keys override Settings on this machine.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export const KEYS = {
  ANTHROPIC_API_KEY: { label: "Claude API key", help: "Used for email drafts from Analyze on Clients. Demo builds use the Claude CLI." },
  TINYFISH_API_KEY: { label: "TinyFish API key", help: "Reads websites that block downloads, and searches the web for leads." },
  SERPAPI_API_KEY: { label: "SerpApi key", help: "Searches Google Maps for leads. Each 20 results use one search from your SerpApi allowance." },
  CONTACTOUT_API_KEY: { label: "ContactOut API key", help: "Optional on Search: finds work emails and phones of a business's decision makers. Each lookup uses ContactOut credits (see contactout.com/api-dashboard)." },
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

/** Reads the saved keys from the database. Call before getKey. */
export async function loadKeys(db: PrismaClient) {
  const rows = await db.setting.findMany({ where: { key: { in: names.map(row) } } });
  state.apiKeys = Object.fromEntries(rows.map((r) => [r.key.slice("apikey:".length), unlock(r.value)]));
}

export const managedByEnv = (name: KeyName) => !!process.env[name]?.trim();

export function getKey(name: KeyName) {
  return process.env[name]?.trim() || state.apiKeys?.[name] || "";
}

export async function setKey(db: PrismaClient, name: KeyName, value: string) {
  const key = row(name);
  if (value) await db.setting.upsert({ where: { key }, create: { key, value: lock(value) }, update: { value: lock(value) } });
  else await db.setting.deleteMany({ where: { key } });
  await loadKeys(db);
}

/** What the page may show: never the key itself. */
export function keyStatus() {
  return names.map((name) => {
    const managed = managedByEnv(name);
    const inDb = !managed && state.apiKeys?.[name];
    const value = getKey(name);
    return { name, ...KEYS[name], managed, saved: !!inDb, hint: value ? `ends in ${value.slice(-4)}` : "", source: inDb ? "saved in Settings" : value ? "from the server or .env" : "" };
  });
}
