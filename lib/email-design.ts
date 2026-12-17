// How every email looks, as plain text and as HTML. Used by the server to send and by the browser to preview.
export const SITE = "https://nyxens.com";
export const PORTFOLIO = "https://nyxens.com/portfolio";

/** The signature is typed in Settings; the rest comes from the mail settings. `unsubscribe` is empty without a public address. */
export type Brand = { company: string; email: string; name: string; role: string; phone: string; address: string; unsubscribe: string };

const WHY = "You are receiving this because we came across your business website.";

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
    ["--", WHY, link ? `Unsubscribe: ${link}` : "If you would rather not hear from me again, just reply and say so.", brand.address].filter(Boolean).join("\n"),
  ].filter(Boolean).join("\n\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const linked = (s: string) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,!?)]/g, (url) => `<a href="${url}" style="color:#5b26b7">${url}</a>`);
const paragraphs = (body: string) => body.trim().split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px">${linked(p).replace(/\n/g, "<br>")}</p>`).join("");

/** Tables and inline styles only: that is what mail programs understand. No images, so nothing is blocked. */
export function composeHtml(body: string, demoUrl: string | null, brand: Brand, to = "", website?: string | null) {
  const link = unsubscribeLink(brand, to);
  const site = theirSite(website);
  const button = (url: string, label: string, filled: boolean) =>
    `<a href="${esc(url)}" style="display:inline-block;margin:0 8px 8px 0;padding:13px 22px;border:2px solid #5b26b7;background:${filled ? "#5b26b7" : "#ffffff"};color:${filled ? "#ffffff" : "#5b26b7"};font-size:14px;font-weight:bold;text-decoration:none">${label}</a>`;
  const small = (text: string) => `<div style="font-size:13px;line-height:20px;color:#536570">${text}</div>`;
  const plainLink = (url: string, label: string, colour = "#5b26b7") => `<a href="${esc(url)}" style="color:${colour}">${esc(label)}</a>`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f2f2f6;font-family:Arial,Helvetica,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff">
<tr><td style="padding:24px 32px;background:#0e1114;border-bottom:4px solid #1dced9">
<a href="${SITE}" style="color:#ffffff;font-size:24px;font-weight:bold;letter-spacing:4px;text-transform:uppercase;text-decoration:none">${esc(brand.company)}</a>
<div style="margin-top:4px;color:#1dced9;font-size:12px;letter-spacing:2px;text-transform:uppercase">Web design and redesign</div></td></tr>
<tr><td style="padding:32px 32px 8px;font-size:15px;line-height:24px;color:#0e1114">${paragraphs(body)}${site ? `<p style="margin:0 0 16px;font-size:13px;color:#536570">Your website: <a href="${esc(site)}" style="color:#5b26b7">${esc(site)}</a></p>` : ""}</td></tr>
<tr><td style="padding:8px 32px 24px">${demoUrl ? button(demoUrl, "See your new design", true) : ""}${button(PORTFOLIO, "See our work", !demoUrl)}</td></tr>
<tr><td style="padding:0 32px 32px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-left:4px solid #5b26b7;padding:2px 0 2px 14px">
${small("Best regards,")}
<div style="font-size:16px;font-weight:bold;color:#0e1114;line-height:24px">${esc(brand.name || brand.company)}</div>
${brand.role || brand.name ? small(esc([brand.role, brand.name ? brand.company : ""].filter(Boolean).join(", "))) : ""}
${brand.phone ? small(esc(brand.phone)) : ""}
${brand.email ? small(plainLink(`mailto:${brand.email}`, brand.email)) : ""}
${small(`${plainLink(SITE, "nyxens.com")} &nbsp;|&nbsp; ${plainLink(PORTFOLIO, "Portfolio")}`)}
</td></tr></table></td></tr>
<tr><td style="padding:20px 32px;background:#f2f2f6;border-top:1px solid #dcdce4;font-size:12px;line-height:18px;color:#536570">
${WHY}<br>${link ? `Do not want these emails? ${plainLink(link, "Unsubscribe", "#536570")}` : "If you would rather not hear from me again, just reply and say so."}
${brand.address ? `<br>${esc(brand.address)}` : ""}</td></tr>
</table></td></tr></table></body></html>`;
}
