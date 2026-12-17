/** A short name for a social link, such as "Facebook" for a facebook.com address. */
const NAMES: [RegExp, string][] = [
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)linkedin\.com$/, "LinkedIn"],
  [/(^|\.)(twitter|x)\.com$/, "X"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)pinterest\.com$/, "Pinterest"],
  [/(^|\.)(wa\.me|whatsapp\.com)$/, "WhatsApp"],
];

export function socialName(address: string) {
  try {
    const host = new URL(address).hostname.toLowerCase();
    return NAMES.find(([pattern]) => pattern.test(host))?.[1] ?? host.replace(/^www\./, "");
  } catch {
    return address.slice(0, 30);
  }
}

/** The social links of a client, as stored (a list of web addresses), ready to show. */
export function socialLinks(value: unknown): { name: string; url: string }[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string" && /^https?:\/\//i.test(v)).map((url) => ({ name: socialName(url), url }));
}
