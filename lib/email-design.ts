// How every email looks, as plain text and as HTML. Used by the server to send and by the browser to preview.
export const SITE = "https://nyxens.com";
export const PORTFOLIO = "https://nyxens.com/portfolio";

/** The signature is typed in Settings; the rest comes from the mail settings. `unsubscribe` is empty without a public address. */
export type Brand = { company: string; email: string; name: string; role: string; phone: string; address: string; unsubscribe: string };

const unsubscribeLink = (brand: Brand, to: string) => (brand.unsubscribe && to ? `${brand.unsubscribe}?email=${encodeURIComponent(to.trim().toLowerCase())}` : brand.unsubscribe);

const signature = (b: Brand) => [b.name, [b.role, b.company].filter(Boolean).join(", "), b.phone, b.email, SITE].filter(Boolean);

/** The client's own site, only when it is a real web address. */
const theirSite = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : "");

/** The written text plus their website, the demo link, signature and footer, which are never left to the model. */
export function composeText(body: string, demoUrl: string | null, brand: Brand, to = "", website?: string | null) {
  const link = unsubscribeLink(brand, to);
  return [
    body.trim(),
    theirSite(website) ? `Your website: ${theirSite(website)}` : "",
    demoUrl ? `Here is the new design: ${demoUrl}` : "",
    `See our work: ${PORTFOLIO}`,
    `Best regards,\n${signature(brand).join("\n")}`,
    link ? `Not interested? Unsubscribe: ${link}` : "Not interested? Just reply and say so.",
  ].filter(Boolean).join("\n\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const linked = (s: string) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,!?)]/g, (url) => `<a href="${url}" style="color:#1155cc">${url}</a>`);
const paragraphs = (body: string) => body.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${linked(p).replace(/\n/g, "<br>")}</p>`).join("");

/** Looks like a mail typed by hand: plain paragraphs, links in the text, a signature and one line at the end. */
export function composeHtml(body: string, demoUrl: string | null, brand: Brand, to = "", website?: string | null) {
  const link = unsubscribeLink(brand, to);
  const site = theirSite(website);
  const a = (url: string, label: string) => `<a href="${esc(url)}" style="color:#1155cc">${esc(label)}</a>`;
  const line = (html: string) => `<p style="margin:0 0 14px">${html}</p>`;
  const sign = [esc(brand.name || brand.company), esc([brand.role, brand.name ? brand.company : ""].filter(Boolean).join(", ")), esc(brand.phone), brand.email ? a(`mailto:${brand.email}`, brand.email) : "", a(SITE, "nyxens.com")].filter(Boolean).join("<br>");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:16px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:22px;color:#222222">
${paragraphs(body)}${site ? line(`Your website: ${a(site, site)}`) : ""}${demoUrl ? line(`Here is the new design: ${a(demoUrl, demoUrl)}`) : ""}${line(`See our work: ${a(PORTFOLIO, PORTFOLIO)}`)}${line(`Best regards,<br>${sign}`)}
<p style="margin:24px 0 0;font-size:12px;color:#777777">${link ? `Not interested? ${a(link, "Unsubscribe")}` : "Not interested? Just reply and say so."}</p>
</body></html>`;
}
