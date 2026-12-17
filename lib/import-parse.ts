// Turns spreadsheet cells into client records. Runs in the browser; the server validates again.
import { toUrl } from "./urls";

export type Row = { businessName: string; websiteUrl: string; email: string; phone: string; location: string; socialLinks: string };

const SOCIAL = /(facebook|instagram|linkedin|twitter|youtube|tiktok|pinterest|yelp)\.com|\/\/(www\.)?(x|fb|youtu)\.(com|be)\//i;
const HEADERS: [keyof Row | "social", RegExp][] = [
  ["social", /social|facebook|instagram|linkedin|twitter|youtube|tiktok/i],
  ["email", /e-?mail/i],
  ["websiteUrl", /web ?site|^web$|url|domain|^site$/i],
  ["phone", /phone|mobile|^tel|contact (no|number)|whatsapp/i],
  ["location", /location|address|city|country|state|area/i],
  ["businessName", /business|company|organi[sz]ation|client|^name$|store|title/i],
];

export function parseRows(cells: unknown[][]): Row[] {
  const text = cells.map((row) => row.map((c) => String(c ?? "").trim()));
  const columns = (text[0] ?? []).map((h) => HEADERS.find(([, pattern]) => pattern.test(h))?.[0]);
  // Without a recognisable heading row, every row is data and values are found by their shape.
  const hasHeader = columns.some(Boolean) && !(text[0] ?? []).some((c) => toUrl(c) || c.includes("@"));

  return text.slice(hasHeader ? 1 : 0).filter((row) => row.some(Boolean)).map((row) => {
    const out: Row = { businessName: "", websiteUrl: "", email: "", phone: "", location: "", socialLinks: "" };
    const social = new Set<string>();
    row.forEach((value, i) => {
      if (!value) return;
      const key = hasHeader ? columns[i] : undefined;
      if (SOCIAL.test(value)) return void social.add(toUrl(value) || value);
      if (key === "social") return void (toUrl(value) && social.add(toUrl(value)));
      if (key && !out[key]) out[key] = key === "email" ? value.split(/[\s,;]+/)[0].toLowerCase() : value;
      else if (!out.email && value.split(/[\s,;]+/).filter(Boolean).every((v) => /^[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}$/i.test(v))) out.email = value.toLowerCase().split(/[\s,;]+/).filter(Boolean).join(", ");
      else if (!out.websiteUrl && /^(https?:\/\/|www\.)|\.[a-z]{2,}(\/|$)/i.test(value) && toUrl(value)) out.websiteUrl = value;
      else if (!key && !out.phone && /^\+?[\d\s().-]{7,}$/.test(value)) out.phone = value;
      else if (!hasHeader && !out.businessName && !toUrl(value)) out.businessName = value;
    });
    out.websiteUrl = toUrl(out.websiteUrl) || out.websiteUrl;
    out.socialLinks = [...social].join("\n");
    if (!out.businessName && toUrl(out.websiteUrl)) out.businessName = new URL(toUrl(out.websiteUrl)).hostname.replace(/^www\./, "");
    return { businessName: out.businessName.slice(0, 190), websiteUrl: out.websiteUrl.slice(0, 500), email: out.email.slice(0, 190), phone: out.phone.slice(0, 60), location: out.location.slice(0, 190), socialLinks: out.socialLinks.slice(0, 2000) };
  });
}
