// Finds contact details in what a website shows: email addresses, phone numbers and social links.
// Pure functions, so the browser step and the TinyFish step share one set of rules and a test can call them directly.

export type Social = { platform: string; url: string };

const PLATFORMS: [string, RegExp][] = [
  ["Facebook", /(^|\.)(facebook|fb)\.com$|^fb\.me$/],
  ["Instagram", /(^|\.)instagram\.com$/],
  ["LinkedIn", /(^|\.)linkedin\.com$/],
  ["YouTube", /(^|\.)(youtube\.com|youtu\.be)$/],
  ["X", /(^|\.)(twitter|x)\.com$/],
  ["TikTok", /(^|\.)tiktok\.com$/],
  ["Pinterest", /(^|\.)pinterest\.[a-z.]+$/],
  ["WhatsApp", /^wa\.me$|(^|\.)whatsapp\.com$/],
  ["Threads", /(^|\.)threads\.net$/],
  ["Yelp", /(^|\.)yelp\.[a-z.]+$/],
];
export const PLATFORM_NAMES = PLATFORMS.map(([name]) => name);

/** Links that share or embed something rather than point at the business's own profile. */
const NOT_A_PROFILE = /sharer|\/share\b|\/intent\/|shareArticle|\/pin\/create|\/embed\/|\/watch\?|\/plugins\/|\/dialog\/|\/tr\?|\/login|\/policy|\/privacy|\/help\b|\/about\/?$|\/hashtag\/|\/explore\/|\/p\/|\/reel\/|\/status\/|\/posts\/|\/photo/i;

const clean = (value: string) => value.replace(/\s+/g, " ").trim();

/** A tidy profile address and the platform it belongs to, or null when the link is not a profile. */
export function socialProfile(href: string): Social | null {
  let url: URL;
  try {
    url = new URL(href.trim());
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const host = url.hostname.toLowerCase();
  const platform = PLATFORMS.find(([, pattern]) => pattern.test(host))?.[0];
  if (!platform) return null;
  const path = url.pathname.replace(/\/{2,}/g, "/").replace(/\/+$/, "");
  if (platform === "WhatsApp") return /^\/\+?\d{6,}$/.test(path) || /send|channel/.test(path) ? { platform, url: `https://${host}${path}${url.search.startsWith("?phone=") ? url.search : ""}` } : null;
  if (!path || path === "/" || NOT_A_PROFILE.test(url.pathname + url.search)) {
    // A YouTube channel can also be given as ?channel_id or /channel/ID; everything else needs a path.
    if (!(platform === "Facebook" && url.pathname.startsWith("/profile.php") && url.searchParams.get("id"))) return null;
  }
  const keep = platform === "Facebook" && url.pathname.startsWith("/profile.php") ? `?id=${url.searchParams.get("id")}` : "";
  return { platform, url: `https://${host.replace(/^(www|m|mobile)\./, "www.").replace(/^www\.(youtu\.be)$/, "$1")}${path}${keep}` };
}

export function mergeSocials(...lists: Social[][]): Social[] {
  const seen = new Set<string>();
  const out: Social[] = [];
  for (const social of lists.flat()) {
    const key = social.url.toLowerCase().replace(/^https?:\/\/(www\.)?/, "");
    if (!seen.has(key)) {
      seen.add(key);
      out.push(social);
    }
  }
  // One profile per platform comes first, so the common case reads Facebook, Instagram, LinkedIn.
  return out.sort((a, b) => PLATFORM_NAMES.indexOf(a.platform) - PLATFORM_NAMES.indexOf(b.platform));
}

// ---- email ------------------------------------------------------------------------------------

const EMAIL = /[a-z0-9._%+'-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,24}/gi;
const NOT_EMAIL = /\.(png|jpe?g|gif|svg|webp|css|js|woff2?|ico)$|@(sentry|example|wixpress|domain|yourdomain|email|mail)\.(com|io)\b|^(your|name|user|username|email|example|test)@|@\d+x\./i;

/** Decodes the "protect this address" scheme some hosts use for email links. */
export function decodeCloudflareEmail(hex: string) {
  try {
    const key = parseInt(hex.slice(0, 2), 16);
    let out = "";
    for (let i = 2; i < hex.length; i += 2) out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
    return decodeURIComponent(escape(out));
  } catch {
    return "";
  }
}

/** Turns "name [at] site [dot] com" back into an address. */
const deobfuscate = (text: string) =>
  text
    .replace(/\s*[\[({]\s*at\s*[\])}]\s*/gi, "@")
    .replace(/\s*[\[({]\s*dot\s*[\])}]\s*/gi, ".")
    .replace(/\s+\(at\)\s+/gi, "@");

export function findEmails(parts: { text?: string; hrefs?: string[]; extra?: string[] }): string[] {
  const found: string[] = [];
  for (const href of parts.hrefs ?? []) {
    if (/^mailto:/i.test(href)) {
      try {
        found.push(...(decodeURIComponent(href.slice(7).split("?")[0]).match(EMAIL) ?? []));
      } catch {
        found.push(...(href.slice(7).split("?")[0].match(EMAIL) ?? []));
      }
    }
  }
  found.push(...(deobfuscate(parts.text ?? "").match(EMAIL) ?? []));
  for (const e of parts.extra ?? []) found.push(...(e.match(EMAIL) ?? []));
  return [...new Set(found.map((e) => e.toLowerCase().replace(/^[.'-]+|[.'-]+$/g, "")))].filter((e) => e.length <= 190 && !NOT_EMAIL.test(e));
}

/** Best address first: the website's own domain, then the people-facing names, then anything else. */
export function rankEmails(emails: string[], host: string) {
  const base = host.replace(/^www\./, "").split(".").slice(-2).join(".");
  const score = (email: string) => {
    const [local, domain] = email.split("@");
    return (domain.endsWith(base) ? 0 : 10) + (/^(info|contact|hello|enquir|admin|office|reception|bookings?|sales|mail|team)/.test(local) ? 0 : 1);
  };
  return [...emails].sort((a, b) => score(a) - score(b));
}

// ---- phone ------------------------------------------------------------------------------------

const PHONE = /(?:\+|00)?\(?\d[\d\s().\-–]{6,19}\d/g;
const LABELLED_ID = /(abn|acn|vat|reg(?:istration)?|id|licen[cs]e|no\.?|number|postcode|zip|isbn|©|copyright)\W{0,3}$/i;

const digitsOf = (value: string) => value.replace(/\D/g, "");

export function findPhones(parts: { text?: string; hrefs?: string[] }): string[] {
  const out = new Map<string, string>();
  const add = (raw: string) => {
    const shown = clean(raw).replace(/^tel:/i, "");
    const digits = digitsOf(shown);
    if (digits.length < 8 || digits.length > 15) return;
    const key = digits.slice(-9);
    if (!out.has(key)) out.set(key, shown);
  };
  // A tel: link is a phone number by definition.
  for (const href of parts.hrefs ?? []) if (/^tel:/i.test(href)) { try { add(decodeURIComponent(href.slice(4).split(";")[0])); } catch { add(href.slice(4)); } }
  const text = parts.text ?? "";
  for (const match of text.matchAll(PHONE)) {
    const raw = match[0];
    const digits = digitsOf(raw);
    if (digits.length < 8 || digits.length > 15) continue;
    // Dates, decimals, ranges and runs of one digit are not phone numbers.
    if (/\d{4}[-–./]\d{1,2}[-–./]\d{1,2}|\d{1,2}[./]\d{1,2}[./]\d{2,4}|^\d+\.\d+$/.test(raw) || /^(\d)\1+$/.test(digits)) continue;
    // Plain digit runs need a phone-like shape: a plus, brackets, a leading zero or separators.
    if (!/^[+(]|^00|^0|[\s.\-–]/.test(raw)) continue;
    const before = text.slice(Math.max(0, (match.index ?? 0) - 12), match.index ?? 0);
    if (LABELLED_ID.test(before) && !/(tel|phone|call|mobile|ph|fax)\W*$/i.test(before)) continue;
    add(raw);
  }
  return [...out.values()];
}

/** Mailbox providers that many small businesses use as their address. */
export const FREE_MAIL = /@(gmail|outlook|hotmail|yahoo|icloud|live|bigpond|optusnet|aol|proton|protonmail)\./i;
