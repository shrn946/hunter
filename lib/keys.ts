// API keys you add on the Settings page. Kept in raw/keys.json on this computer only: the folder is never
// committed or deployed, and the keys never go into the database that the live site shares.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

export const KEYS = {
  ANTHROPIC_API_KEY: { label: "Claude API key", help: "Leave empty to use the Claude plan signed in on this computer. With a key, analysis, demos and proposals are billed to the API." },
  TINYFISH_API_KEY: { label: "TinyFish API key", help: "Reads websites that block downloads, and searches the web for leads." },
  SERPAPI_API_KEY: { label: "SerpApi key", help: "Searches Google Maps for leads. Each 20 results use one search from your SerpApi allowance." },
} as const;
export type KeyName = keyof typeof KEYS;

const file = () => process.env.KEYS_FILE || path.join(process.cwd(), "raw", "keys.json");

function saved(): Partial<Record<KeyName, string>> {
  try {
    return JSON.parse(readFileSync(file(), "utf8"));
  } catch {
    return {};
  }
}

/** The saved key, or else the one set in the environment or .env. */
export const getKey = (name: KeyName) => saved()[name] || process.env[name] || "";

export function setKey(name: KeyName, value: string) {
  const all = saved();
  if (value) all[name] = value;
  else delete all[name];
  mkdirSync(path.dirname(file()), { recursive: true });
  writeFileSync(file(), JSON.stringify(all, null, 2), { mode: 0o600 });
}

/** What the page may show: never the key itself. */
export function keyStatus() {
  const own = saved();
  return (Object.keys(KEYS) as KeyName[]).map((name) => {
    const value = own[name] || process.env[name] || "";
    return { name, ...KEYS[name], saved: !!own[name], hint: value ? `ends in ${value.slice(-4)}` : "", source: own[name] ? "saved here" : value ? "from .env or Windows" : "" };
  });
}
