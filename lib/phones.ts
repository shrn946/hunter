// Phone numbers written one way, with what kind of line each is. Rules from the phone numbering plans (libphonenumber), not AI.
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js/max";

export type PhoneInfo = {
  /** Written the international way, "+61 3 9000 0000", or as typed when it cannot be read. */
  text: string;
  /** Country code and digits, "61390000000", or "" when the country is not known. */
  number: string;
  type: "mobile" | "landline" | "either" | "other" | "unknown";
};

const NAMES: [RegExp, CountryCode][] = [
  [/australia|\.au\b/i, "AU"], [/united states|\busa\b|\bus\b/i, "US"], [/canada|\.ca\b/i, "CA"], [/united kingdom|england|scotland|wales|\.uk\b/i, "GB"], [/ireland|\.ie\b/i, "IE"],
  [/new zealand|\.nz\b/i, "NZ"], [/germany|\.de\b/i, "DE"], [/france|\.fr\b/i, "FR"], [/spain|\.es\b/i, "ES"], [/italy|\.it\b/i, "IT"], [/netherlands|\.nl\b/i, "NL"], [/sweden|\.se\b/i, "SE"],
  [/norway|\.no\b/i, "NO"], [/denmark|\.dk\b/i, "DK"], [/finland|\.fi\b/i, "FI"], [/portugal|\.pt\b/i, "PT"], [/belgium|\.be\b/i, "BE"], [/switzerland|\.ch\b/i, "CH"], [/austria|\.at\b/i, "AT"],
  [/poland|\.pl\b/i, "PL"], [/hungary|\.hu\b/i, "HU"], [/pakistan|\.pk\b/i, "PK"], [/india|\.in\b/i, "IN"],
];
export const countryOf = (hints: string): CountryCode | undefined => NAMES.find(([re]) => re.test(hints))?.[1];

const TYPE: Record<string, PhoneInfo["type"]> = { MOBILE: "mobile", FIXED_LINE: "landline", FIXED_LINE_OR_MOBILE: "either", TOLL_FREE: "other", PREMIUM_RATE: "other", VOIP: "other", PERSONAL_NUMBER: "other", SHARED_COST: "other", UAN: "other", PAGER: "other", VOICEMAIL: "other" };

/** One number, tidied. `hints` is text with the country in it (address, website, country name). */
export function readPhone(raw: string, hints = ""): PhoneInfo {
  const text = raw.trim();
  let parsed = parsePhoneNumberFromString(text, countryOf(hints));
  // Typed with another country code but no "+" (92 322 6682496): read as the local number of the address's country it is not valid, so try it as an international number.
  if (!text.startsWith("+") && !parsed?.isValid()) {
    const intl = parsePhoneNumberFromString(`+${text.replace(/\D/g, "")}`);
    if (intl?.isValid()) parsed = intl;
  }
  if (!parsed || !parsed.isPossible()) return { text, number: "", type: "unknown" };
  return { text: parsed.formatInternational(), number: parsed.number.replace(/\D/g, ""), type: TYPE[parsed.getType() ?? ""] ?? "unknown" };
}

const SPLIT = /[,;|\n]| or /i;
/** A field with one or several numbers, each tidied; the same number twice is shown once. */
export function readPhones(value: string, hints = ""): PhoneInfo[] {
  const seen = new Set<string>();
  return value.split(SPLIT).map((p) => p.trim()).filter((p) => p && !/\d\.\d\s*\(\d/.test(p)).map((p) => readPhone(p, hints)).filter((p) => {
    const key = (p.number || p.text.replace(/\D/g, "")).slice(-9);
    return !seen.has(key) && !!seen.add(key);
  });
}

/** Numbers joined as they are kept in the phone field. */
export const joinPhones = (list: PhoneInfo[]) => list.map((p) => p.text).join(", ");

export const TYPE_LABEL: Record<PhoneInfo["type"], string> = { mobile: "Mobile", landline: "Landline", either: "Mobile or landline", other: "Special line", unknown: "" };

/** A number written the way phone numbers are, not a run of digits that only looks like one. */
export const plausible = (p: string) => /^(\+\d{1,3}[\s.\-]?)?\(?\d{2,4}\)?[\s.\-]?\d{3,4}[\s.\-]?\d{3,4}$/.test(p.trim());

/** Each number with what is known about WhatsApp: your yes or no mark (`marks` maps number to answer). */
export function phonesWithMarks(value: string, hints: string, marks: Map<string, string>) {
  return readPhones(value, hints).map((p) => {
    const m = p.number ? marks.get(p.number) : undefined;
    return { ...p, whatsapp: (m === "yes" || m === "no" ? m : "") as "yes" | "no" | "site" | "" };
  });
}
