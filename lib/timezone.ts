// Where a business is, as an IANA time zone, and 9:00 AM there. The zone names carry the daylight saving rules
// (the runtime's own time zone data), so a send time worked out for a zone is right in summer and winter
// without anyone changing it.
import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { countryOf } from "./phones";

export type Detected = { zone: string; label: string; sure: boolean };

const US: Record<string, [string, string]> = {
  AL: ["Alabama", "America/Chicago"], AK: ["Alaska", "America/Anchorage"], AZ: ["Arizona", "America/Phoenix"], AR: ["Arkansas", "America/Chicago"], CA: ["California", "America/Los_Angeles"],
  CO: ["Colorado", "America/Denver"], CT: ["Connecticut", "America/New_York"], DE: ["Delaware", "America/New_York"], DC: ["District of Columbia", "America/New_York"], FL: ["Florida", "America/New_York"],
  GA: ["Georgia", "America/New_York"], HI: ["Hawaii", "Pacific/Honolulu"], ID: ["Idaho", "America/Boise"], IL: ["Illinois", "America/Chicago"], IN: ["Indiana", "America/Indiana/Indianapolis"],
  IA: ["Iowa", "America/Chicago"], KS: ["Kansas", "America/Chicago"], KY: ["Kentucky", "America/New_York"], LA: ["Louisiana", "America/Chicago"], ME: ["Maine", "America/New_York"],
  MD: ["Maryland", "America/New_York"], MA: ["Massachusetts", "America/New_York"], MI: ["Michigan", "America/Detroit"], MN: ["Minnesota", "America/Chicago"], MS: ["Mississippi", "America/Chicago"],
  MO: ["Missouri", "America/Chicago"], MT: ["Montana", "America/Denver"], NE: ["Nebraska", "America/Chicago"], NV: ["Nevada", "America/Los_Angeles"], NH: ["New Hampshire", "America/New_York"],
  NJ: ["New Jersey", "America/New_York"], NM: ["New Mexico", "America/Denver"], NY: ["New York", "America/New_York"], NC: ["North Carolina", "America/New_York"], ND: ["North Dakota", "America/Chicago"],
  OH: ["Ohio", "America/New_York"], OK: ["Oklahoma", "America/Chicago"], OR: ["Oregon", "America/Los_Angeles"], PA: ["Pennsylvania", "America/New_York"], RI: ["Rhode Island", "America/New_York"],
  SC: ["South Carolina", "America/New_York"], SD: ["South Dakota", "America/Chicago"], TN: ["Tennessee", "America/Chicago"], TX: ["Texas", "America/Chicago"], UT: ["Utah", "America/Denver"],
  VT: ["Vermont", "America/New_York"], VA: ["Virginia", "America/New_York"], WA: ["Washington", "America/Los_Angeles"], WV: ["West Virginia", "America/New_York"], WI: ["Wisconsin", "America/Chicago"], WY: ["Wyoming", "America/Denver"],
};
const CA: Record<string, [string, string]> = {
  ON: ["Ontario", "America/Toronto"], QC: ["Quebec", "America/Toronto"], BC: ["British Columbia", "America/Vancouver"], AB: ["Alberta", "America/Edmonton"], SK: ["Saskatchewan", "America/Regina"],
  MB: ["Manitoba", "America/Winnipeg"], NS: ["Nova Scotia", "America/Halifax"], NB: ["New Brunswick", "America/Moncton"], PE: ["Prince Edward Island", "America/Halifax"], NL: ["Newfoundland and Labrador", "America/St_Johns"],
  YT: ["Yukon", "America/Whitehorse"], NT: ["Northwest Territories", "America/Yellowknife"], NU: ["Nunavut", "America/Iqaluit"],
};
const AU: Record<string, [string, string]> = {
  NSW: ["New South Wales", "Australia/Sydney"], VIC: ["Victoria", "Australia/Melbourne"], QLD: ["Queensland", "Australia/Brisbane"], SA: ["South Australia", "Australia/Adelaide"], WA: ["Western Australia", "Australia/Perth"],
  TAS: ["Tasmania", "Australia/Hobart"], NT: ["Northern Territory", "Australia/Darwin"], ACT: ["Australian Capital Territory", "Australia/Sydney"],
};
const ONE: Record<string, string> = {
  GB: "Europe/London", IE: "Europe/Dublin", NZ: "Pacific/Auckland", DE: "Europe/Berlin", FR: "Europe/Paris", ES: "Europe/Madrid", IT: "Europe/Rome", NL: "Europe/Amsterdam", SE: "Europe/Stockholm",
  NO: "Europe/Oslo", DK: "Europe/Copenhagen", FI: "Europe/Helsinki", PT: "Europe/Lisbon", BE: "Europe/Brussels", CH: "Europe/Zurich", AT: "Europe/Vienna", PL: "Europe/Warsaw", HU: "Europe/Budapest",
  CZ: "Europe/Prague", GR: "Europe/Athens", RO: "Europe/Bucharest", BG: "Europe/Sofia", IN: "Asia/Kolkata", PK: "Asia/Karachi", BD: "Asia/Dhaka", LK: "Asia/Colombo", NP: "Asia/Kathmandu",
  AE: "Asia/Dubai", SA_: "Asia/Riyadh", QA: "Asia/Qatar", IL: "Asia/Jerusalem", TR: "Europe/Istanbul", EG: "Africa/Cairo", ZA: "Africa/Johannesburg", NG: "Africa/Lagos", KE: "Africa/Nairobi",
  SG: "Asia/Singapore", MY: "Asia/Kuala_Lumpur", PH: "Asia/Manila", HK: "Asia/Hong_Kong", JP: "Asia/Tokyo", KR: "Asia/Seoul", TH: "Asia/Bangkok", VN: "Asia/Ho_Chi_Minh", ID: "Asia/Jakarta",
  BR: "America/Sao_Paulo", AR: "America/Argentina/Buenos_Aires", MX: "America/Mexico_City", CL: "America/Santiago", CO: "America/Bogota", PE: "America/Lima",
};
const TLD: Record<string, string> = { au: "AU", uk: "GB", ca: "CA", us: "US", nz: "NZ", ie: "IE", de: "DE", fr: "FR", es: "ES", it: "IT", nl: "NL", se: "SE", no: "NO", dk: "DK", fi: "FI", pt: "PT", be: "BE", ch: "CH", at: "AT", pl: "PL", in: "IN", pk: "PK", ae: "AE", sg: "SG", za: "ZA" };
const NAME = (c: string) => { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(c) ?? c; } catch { return c; } };

const has = (text: string, word: string) => new RegExp(`(^|[^a-z])${word}([^a-z]|$)`, "i").test(text);

/** The country of a business, from its address, phone number or website, with how sure that is. */
function countryFrom(location: string, phone: string, website: string): { code: string; how: string } | null {
  const hint = `${location} ${website}`;
  const named = countryOf(hint);
  if (named) return { code: named, how: "the address" };
  for (const p of phone.split(/[,;|\n]/).map((x) => x.trim()).filter(Boolean)) {
    const intl = parsePhoneNumberFromString(p.startsWith("+") ? p : `+${p.replace(/\D/g, "")}`);
    if (intl?.country && intl.isValid()) return { code: intl.country, how: "the phone number" };
    const local = parsePhoneNumberFromString(p, countryOf(hint));
    if (local?.country && local.isValid()) return { code: local.country, how: "the phone number" };
  }
  const tld = /\.([a-z]{2})(?:[/:?#]|$)/i.exec(website.replace(/^https?:\/\/[^/]*?(\.co|\.com|\.org|\.net)(?=\.[a-z]{2}(?:[/:?#]|$))/i, "$&"))?.[1]?.toLowerCase();
  if (tld && TLD[tld]) return { code: TLD[tld], how: "the website address" };
  return null;
}

function regionIn(table: Record<string, [string, string]>, text: string, abbreviations = true) {
  for (const [abbr, [name, zone]] of Object.entries(table)) if (has(text, name)) return { abbr, name, zone };
  if (abbreviations) for (const [abbr, [name, zone]] of Object.entries(table)) if (new RegExp(`(^|[^A-Za-z])${abbr}([^A-Za-z]|$)`).test(text)) return { abbr, name, zone };
  return null;
}

/** The time zone of a business. `sure` is false when the state or region could not be read and a main zone of the country is assumed. */
export function detectZone(input: { location?: string | null; phone?: string | null; website?: string | null }): Detected | null {
  const location = input.location ?? "", phone = input.phone ?? "", website = input.website ?? "";
  // A state named in the address settles the country too.
  const us = regionIn(US, location), ca = regionIn(CA, location), au = regionIn(AU, location);
  const found = countryFrom(location, phone, website);
  const code = found?.code ?? (au && /australia|\bau\b/i.test(location) ? "AU" : us ? "US" : null);
  if (!code) return null;
  if (code === "US") return us ? { zone: us.zone, label: `${us.name}, United States`, sure: true } : { zone: "America/New_York", label: `United States (state not found, Eastern time assumed)`, sure: false };
  if (code === "CA") return ca ? { zone: ca.zone, label: `${ca.name}, Canada`, sure: true } : { zone: "America/Toronto", label: "Canada (province not found, Eastern time assumed)", sure: false };
  if (code === "AU") return au ? { zone: au.zone, label: `${au.name}, Australia`, sure: true } : { zone: "Australia/Sydney", label: "Australia (state not found, Sydney time assumed)", sure: false };
  const zone = ONE[code];
  return zone ? { zone, label: `${NAME(code)} (from ${found?.how ?? "the address"})`, sure: true } : null;
}

export { dayIn, nextNine, nineAfterDays, nineOnDate, validZone } from "./zone-time";
