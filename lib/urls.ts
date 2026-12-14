/** A full web address, or "" when the text is not one. Adds https:// to a bare domain. */
export function toUrl(value: string) {
  const text = value.trim();
  if (!text || /\s/.test(text) || (text.includes("@") && !/^https?:\/\//i.test(text))) return "";
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return /^https?:$/.test(url.protocol) && /\.[a-z]{2,}$/i.test(url.hostname) && url.href.length <= 500 ? url.href : "";
  } catch {
    return "";
  }
}

/** Two addresses with the same key are the same website. */
export function urlKey(value: string) {
  const href = toUrl(value);
  if (!href) return "";
  const url = new URL(href);
  return url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/(index\.(html?|php))?$/, "").replace(/\/$/, "");
}
