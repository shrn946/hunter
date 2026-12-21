// Reads each found website for an email, a phone and the platform it is built on.
import { load } from "cheerio";
import { analyzeSite } from "./analyze";
import { categorize } from "./site-category";
import { findEmails, findPhones, mergeSocials, rankEmails, socialProfile, type Social } from "./contacts";
import { splitEmails } from "./emails";
import { OTHER } from "./site-category";
import { urlKey } from "./urls";
import { getKey } from "./keys";
import { readPhones, joinPhones, plausible } from "./phones";
import { fetchPage } from "./safe-fetch";

const PLATFORMS: [string, RegExp][] = [
  ["Shopify", /cdn\.shopify\.com|myshopify/],
  ["WooCommerce (WordPress)", /woocommerce/],
  ["WordPress", /wp-content|wp-includes|wp-json/],
  ["Wix", /wixstatic\.com|x-wix-|wix\.com/],
  ["Squarespace", /squarespace\.com|sqsp/],
  ["Webflow", /webflow\.(com|io)|data-wf-(page|site)/],
  ["Weebly", /weebly\.com|editmysite\.com/],
  ["GoDaddy Builder", /godaddysites|wsimg\.com/],
  ["Joomla", /\/media\/jui\/|joomla/],
  ["Drupal", /drupal-settings-json|\/sites\/default\/files/],
  ["Magento", /magento|mage\/cookies/],
  ["Next.js", /_next\/static/],
  ["Nuxt", /_nuxt\//],
];

/** Country from the end of the web address, used only when the search itself named no country. */
const TLD: Record<string, string> = { au: "Australia", us: "United States", ca: "Canada", uk: "United Kingdom", ie: "Ireland", nz: "New Zealand", de: "Germany", fr: "France", es: "Spain", it: "Italy", nl: "Netherlands", se: "Sweden", no: "Norway", dk: "Denmark", fi: "Finland", pt: "Portugal", be: "Belgium", ch: "Switzerland", at: "Austria", pl: "Poland" };
export const countryFromUrl = (url: string) => {
  try {
    const tld = new URL(url).hostname.split(".").pop() ?? "";
    return TLD[tld] ?? "";
  } catch {
    return "";
  }
};

export type Contact = { email: string; platform: string; phone: string; socials: string[]; whatsapp: string; category: string; name: string };
const EMPTY: Contact = { email: "", phone: "", platform: "", socials: [], whatsapp: "", category: "", name: "" };

/** The number in a wa.me or api.whatsapp.com link, digits only with the country code. */
const whatsappNumber = (links: string[]) => {
  for (const l of links) {
    const m = l.match(/wa\.me\/\+?(\d{8,15})|whatsapp\.com\/send\/?\?[^#]*phone=\+?(\d{8,15})|[?&]phone=\+?(\d{8,15})/i);
    if (m) return `+${m[1] || m[2] || m[3]}`;
  }
  return "";
};

async function one(website: string): Promise<Contact> {
  const out: Contact = { ...EMPTY };
  try {
    const { html } = await fetchPage(website);
    out.platform = PLATFORMS.find(([, re]) => re.test(html.toLowerCase()))?.[0] ?? "Custom / unknown";
    const $ = load(html);
    const hrefs = $("a[href]").map((_, e) => $(e).attr("href") ?? "").get();
    out.whatsapp = whatsappNumber(hrefs);
    const title = $("title").text();
    out.name = ($('meta[property="og:site_name"]').attr("content") || title.split(/\s[|–—-]\s/)[0] || "").replace(/\s+/g, " ").trim().slice(0, 190);
    const lead = [title, $('meta[name="description"]').attr("content"), ...$("h1, h2").map((_, e) => $(e).text()).get().slice(0, 8)].join(" ");
    $("script, style, noscript, svg, template").remove();
    out.category = categorize(lead, $("body").text().replace(/\s+/g, " "));
  } catch {
    out.platform = "Could not open";
    return out;
  }
  try {
    const found = await analyzeSite(website);
    out.email = found.email;
    // Every number found on the pages, tidied; numbers like 911 or 988 are not the business line.
    out.phone = joinPhones(readPhones(found.phones.filter((p) => p.replace(/\D/g, "").length >= 8).join(", "), website));
    out.socials = found.socialLinks;
    out.whatsapp ||= whatsappNumber(found.socialLinks);
  } catch {
    // The page opened but gave no contacts.
  }
  return out;
}

type TinyPage = { url: string; text: string; links: string[]; title: string; description: string };

/** TinyFish Fetch (free): opens pages in a real browser, so scripts run, and returns the text and every link. Up to 10 addresses a request. */
async function tinyfish(urls: string[]): Promise<Map<string, TinyPage>> {
  const key = getKey("TINYFISH_API_KEY");
  const out = new Map<string, TinyPage>();
  if (!key) return out;
  for (let i = 0; i < urls.length; i += 10) {
    const chunk = urls.slice(i, i + 10);
    try {
      const res = await fetch(process.env.TINYFISH_FETCH_URL || "https://api.fetch.tinyfish.ai", {
        method: "POST", headers: { "X-API-Key": key, "Content-Type": "application/json" },
        body: JSON.stringify({ urls: chunk, format: "markdown", links: true, page_metadata: true, per_url_timeout_ms: 40_000, purpose: "Find public contact details, WhatsApp, social links and the kind of business on a company website" }),
        signal: AbortSignal.timeout(100_000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { results?: Record<string, unknown>[] };
      (json.results ?? []).forEach((r, k) => {
        const links = Array.isArray(r.links) ? r.links.map((l) => (typeof l === "string" ? l : String((l as { url?: string; href?: string })?.url ?? (l as { href?: string })?.href ?? ""))).filter(Boolean) : [];
        const page: TinyPage = { url: String(r.final_url ?? r.url ?? ""), text: String(r.text ?? ""), links, title: String(r.title ?? ""), description: String(r.description ?? "") };
        out.set(urlKey(String(r.url ?? "")) || urlKey(page.url) || urlKey(chunk[k] ?? ""), page);
      });
    } catch {
      // This batch gave nothing; the downloaded pages still count.
    }
  }
  return out;
}

/** What a TinyFish page adds to what the download found. Nothing already found is replaced. */
function addTiny(out: Contact, pages: TinyPage[], website: string, hints: string) {
  if (!pages.length) return;
  const host = new URL(website).hostname;
  const text = pages.map((p) => `${p.title} ${p.description} ${p.text}`).join(" ");
  const hrefs = pages.flatMap((p) => p.links);
  const mails = [...new Set([...splitEmails(out.email), ...findEmails({ text, hrefs })])];
  out.email = rankEmails(mails, host).slice(0, 3).join(", ");
  out.phone = joinPhones(readPhones([...readPhones(out.phone, hints).map((p) => p.text), ...findPhones({ text, hrefs }).filter(plausible)].join(", "), hints).slice(0, 5));
  const socials = mergeSocials(out.socials.map(socialProfile).filter((x): x is Social => !!x), hrefs.map(socialProfile).filter((x): x is Social => !!x));
  out.socials = socials.map((x) => x.url);
  out.whatsapp ||= whatsappNumber(hrefs);
  if (!out.category || out.category === OTHER) out.category = categorize(`${pages[0].title} ${pages[0].description}`, text);
  if (!out.name) out.name = pages[0].title.split(/\s[|–—-]\s/)[0].trim().slice(0, 190);
  if (out.platform === "Could not open") out.platform = "Custom / unknown";
}

/** Reads the websites: our own download first, then TinyFish Fetch on every site, then TinyFish on the contact pages of sites still missing an email or phone. Never throws. */
export async function enrich(websites: string[], limit = 5) {
  const result = new Map<string, Contact>();
  const queue = [...new Set(websites.filter(Boolean))];
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    for (let site = queue.shift(); site; site = queue.shift()) {
      result.set(site, await Promise.race([one(site), new Promise<Contact>((r) => setTimeout(() => r({ ...EMPTY, platform: "Timed out" }), 25_000))]));
    }
  }));
  const sites = [...result.keys()];
  const tiny = await tinyfish(sites);
  const lacking: string[] = [];
  const contactPages = new Map<string, string[]>();
  for (const site of sites) {
    const page = tiny.get(urlKey(site));
    const c = result.get(site)!;
    if (c.platform === "Timed out") c.platform = "Custom / unknown";
    if (page) addTiny(c, [page], site, site);
    // Sites still without an email or phone: their contact and about pages, found among the links TinyFish returned.
    if (page && (!c.email || !c.phone)) {
      const host = new URL(site).hostname;
      const more = [...new Set(page.links.filter((l) => /contact|about|reach|touch|find-us|location/i.test(l)).filter((l) => { try { return new URL(l).hostname === host; } catch { return false; } }))].slice(0, 2);
      if (more.length) { contactPages.set(site, more); lacking.push(...more); }
    }
  }
  if (lacking.length) {
    const extra = await tinyfish(lacking);
    for (const [site, links] of contactPages) addTiny(result.get(site)!, links.map((l) => extra.get(urlKey(l))).filter((p): p is TinyPage => !!p), site, site);
  }
  return result;
}
