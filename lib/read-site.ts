import { load } from "cheerio";
import { fetchPage } from "./safe-fetch";

/** A plain-text summary of a client's home page, for the prompt. */
export async function readSite(address: string) {
  const { url, html } = await fetchPage(address);
  const $ = load(html);
  const absolute = (value = "") => {
    try {
      const u = new URL(value, url);
      return /^https?:$/.test(u.protocol) ? u.href : "";
    } catch {
      return "";
    }
  };
  const clean = (value: string) => value.replace(/\s+/g, " ").trim();
  const images = [...new Set($("img").map((_, e) => absolute($(e).attr("src") || $(e).attr("data-src"))).get().filter(Boolean))].slice(0, 15);
  const links = [...new Set($("nav a, header a").map((_, e) => clean($(e).text())).get().filter(Boolean))].slice(0, 20);
  const headings = $("h1, h2, h3").map((_, e) => clean($(e).text())).get().filter(Boolean).slice(0, 40);
  const title = clean($("title").text());
  const description = $('meta[name="description"]').attr("content") ?? "";
  const phoneFriendly = $('meta[name="viewport"]').length > 0;
  $("script, style, noscript, svg, template").remove();
  $("br, p, div, li, h1, h2, h3, h4, section, td").append(" ");

  return [
    `Address: ${url.href}`,
    `Title: ${title}`,
    `Description: ${description}`,
    `Has a mobile viewport tag: ${phoneFriendly ? "yes" : "no"}`,
    `Menu: ${links.join(" | ")}`,
    `Headings: ${headings.join(" | ")}`,
    `Images:\n${images.join("\n")}`,
    `Page text:\n${clean($("body").text()).slice(0, 9000)}`,
  ].join("\n");
}
