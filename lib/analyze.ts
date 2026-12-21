// Reads a business website for its name, contacts and social links.
import { load } from "cheerio";
import { findPhones } from "./contacts";
import { fetchPage } from "./safe-fetch";

export type Found = { businessName: string; email: string; phone: string; phones: string[]; location: string; socialLinks: string[]; details: string };

const SOCIAL = /^https?:\/\/(www\.|m\.)?(facebook|instagram|linkedin|twitter|x|youtube|tiktok|pinterest)\.com\/.+|^https?:\/\/(wa\.me|api\.whatsapp\.com|youtu\.be)\/.+/i;
const SHARING = /sharer|\/share\b|\/share\?|\/intent\/|shareArticle|\/pin\/create|\/embed\/|\/watch\?/i;
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const NOT_EMAIL = /\.(png|jpe?g|gif|svg|webp)$|@(sentry|example|wixpress|domain)\b/i;

const clean = (value: string) => value.replace(/\s+/g, " ").trim();
const unique = (list: string[]) => [...new Set(list.filter(Boolean))];

async function readPage(address: string) {
  const { url, html } = await fetchPage(address);
  const $ = load(html);
  const links = $("a[href]").map((_, e) => {
    try {
      return { href: new URL($(e).attr("href")!.trim(), url).href, text: clean($(e).text()) };
    } catch {
      return null;
    }
  }).get().filter((l) => l !== null);
  const structured = $('script[type="application/ld+json"]').map((_, e) => clean($(e).text())).get().join(" ").slice(0, 3000);
  const title = clean($("title").text());
  const siteName = clean($('meta[property="og:site_name"]').attr("content") ?? "");
  const description = clean($('meta[name="description"]').attr("content") ?? "");
  $("script, style, noscript, svg, template").remove();
  $("br, p, div, li, h1, h2, h3, h4, section, td, a").append(" ");
  const body = clean($("body").text());

  const mailto = links.filter((l) => l.href.startsWith("mailto:")).map((l) => decodeURIComponent(l.href.slice(7).split("?")[0]));
  return {
    url,
    links,
    title,
    siteName,
    description,
    structured,
    // Contact details usually sit at the bottom, so keep both ends of a long page.
    text: body.length > 7000 ? `${body.slice(0, 5000)} ... ${body.slice(-2000)}` : body,
    emails: unique([...mailto, ...(`${body} ${structured}`.match(EMAIL) ?? [])].map((v) => v.toLowerCase())).filter((v) => !NOT_EMAIL.test(v)),
    // Numbers in tel: links first, then any written in the page text or its structured data.
    phones: unique([...links.filter((l) => l.href.startsWith("tel:")).map((l) => clean(decodeURIComponent(l.href.slice(4)))), ...findPhones({ text: `${body} ${structured.replace(/"telephone"\s*:\s*"/g, " tel ")}` }).filter((p) => /^(\+\d{1,3}[\s.\-]?)?\(?\d{2,4}\)?[\s.\-]?\d{3,4}[\s.\-]?\d{3,4}$/.test(p.trim()))]),
    socials: unique(links.map((l) => l.href).filter((h) => SOCIAL.test(h) && !SHARING.test(h))),
  };
}

export async function analyzeSite(address: string): Promise<Found> {
  const home = await readPage(address);
  const host = home.url.hostname;
  const more = unique(
    home.links
      .filter((l) => /contact|about|reach[- ]us|get[- ]in[- ]touch/i.test(`${l.text} ${l.href}`))
      .map((l) => l.href.split("#")[0])
      .filter((h) => /^https?:/.test(h) && new URL(h).hostname === host && h !== home.url.href),
  ).slice(0, 2);
  // A broken contact page should not spoil the whole analysis.
  const pages = [home, ...(await Promise.all(more.map((h) => readPage(h).catch(() => null)))).filter((p) => p !== null)];

  const emails = unique(pages.flatMap((p) => p.emails));
  const phones = unique(pages.flatMap((p) => p.phones));
  const socialLinks = unique(pages.flatMap((p) => p.socials)).slice(0, 10);

  return {
    businessName: (home.siteName || home.title.split(/\s[|–—-]\s/)[0] || host.replace(/^www\./, "")).slice(0, 190),
    email: emails[0] ?? "",
    phone: phones[0] ?? "",
    phones: phones.slice(0, 6),
    location: "",
    socialLinks,
    details: home.description,
  };
}
