// Finds businesses that could become leads: Google Maps through SerpApi, and web results through TinyFish.
import { getKey } from "./keys";
import { toUrl, urlKey } from "./urls";

export type Candidate = { name: string; website: string; phone: string; address: string; source: "Google Maps" | "Web"; email?: string; socials?: string[]; platform?: string; category?: string; country?: string; state?: string; city?: string; whatsapp?: string };

/** Directories, social networks and the like are listings about businesses, not their websites. */
const NOT_A_BUSINESS = /(^|\.)(facebook|instagram|linkedin|youtube|reddit|wikipedia|google|yelp|yellowpages|truelocal|healthengine|hotdoc|psychologytoday|tripadvisor|startlocal|hotfrog|womo|productreview|seek|indeed|whitecoat|tiktok|pinterest|twitter|x)\.(com|org|net)(\.[a-z]{2})?$|\.gov(\.[a-z]{2})?$/i;

async function getJson(url: string, headers?: Record<string, string>) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(60_000) });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(typeof body.error === "string" ? body.error.slice(0, 160) : `status ${res.status}`);
  return body;
}

type Place = { title?: string; website?: string; phone?: string; address?: string; gps_coordinates?: { latitude: number; longitude: number } };

async function maps(query: string, amount: number, key: string) {
  const places: Place[] = [];
  let ll = "";
  for (let start = 0; start < amount; start += 20) {
    const params = new URLSearchParams({ engine: "google_maps", type: "search", q: query, api_key: key, ...(start && { start: String(start), ll }) });
    const body = await getJson(`https://serpapi.com/search.json?${params}`);
    if (typeof body.error === "string" && !places.length) throw new Error(body.error.slice(0, 160));
    const page = (body.local_results ?? []) as Place[];
    places.push(...page);
    // Further pages need the map position, taken from the first result.
    const gps = places.find((p) => p.gps_coordinates)?.gps_coordinates;
    if (page.length < 20 || !gps) break;
    ll = `@${gps.latitude},${gps.longitude},12z`;
  }
  // SerpApi always answers with up to 20; asking for fewer only shortens the list.
  return places.filter((p) => p.title).slice(0, amount).map((p): Candidate => ({ name: p.title!, website: toUrl(p.website ?? "") || "", phone: p.phone ?? "", address: p.address ?? "", source: "Google Maps" }));
}

async function web(query: string, amount: number, key: string) {
  const out: Candidate[] = [];
  // A web page holds about ten results, many of them directories, so several pages are read.
  for (let page = 0; page < Math.ceil(amount / 5) && out.length < amount; page++) {
    const body = await getJson(`https://api.search.tinyfish.ai?${new URLSearchParams({ query, page: String(page) })}`, { "X-API-Key": key });
    const results = (body.results ?? []) as { title?: string; url?: string }[];
    for (const r of results) {
      const url = toUrl(r.url ?? "");
      if (!url) continue;
      const site = new URL(url);
      if (NOT_A_BUSINESS.test(site.hostname) || out.some((o) => o.website === `${site.origin}/`)) continue;
      // Page titles are often just "Home" or "About Us": then another part of the title, or the address, names it.
      const name = (r.title ?? "").split(/\s[|–—-]\s/).map((t) => t.trim()).find((t) => t && !/^(home|home ?page|about|about us|contact|contact us|welcome|our team|services)$/i.test(t)) || site.hostname.replace(/^www\./, "");
      out.push({ name, website: `${site.origin}/`, phone: "", address: "", source: "Web" });
    }
    if (!results.length) break;
  }
  return out.slice(0, amount);
}

/** Both services, one business per website. Google Maps comes first as it has names, phones and addresses. */
export async function searchLeads(what: string, where: string, amount: number, use: { maps: boolean; web: boolean }) {
  const query = where ? `${what} in ${where}` : what;
  const notes: string[] = [];
  const run = async (label: string, keyName: "SERPAPI_API_KEY" | "TINYFISH_API_KEY", wanted: boolean, search: (q: string, n: number, key: string) => Promise<Candidate[]>): Promise<Candidate[]> => {
    if (!wanted) return [];
    const key = getKey(keyName);
    if (!key) {
      notes.push(`${label}: add its key on the Settings page.`);
      return [];
    }
    try {
      return await search(query, amount, key);
    } catch (e) {
      notes.push(`${label}: ${(e as Error).message}`);
      return [];
    }
  };
  const lists = await Promise.all([run("Google Maps (SerpApi)", "SERPAPI_API_KEY", use.maps, maps), run("Web (TinyFish)", "TINYFISH_API_KEY", use.web, web)]);
  const seen = new Set<string>();
  const results = lists.flat().filter((c) => {
    const id = urlKey(c.website).split("/")[0] || `name:${c.name.toLowerCase()}|${c.phone.replace(/\D/g, "")}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return { results, notes };
}
