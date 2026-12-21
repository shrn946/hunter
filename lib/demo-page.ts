/** Every demo tab shows the same small green "C", so it is easy to tell from the main site. It is added when
 *  the page is served, so demos made before and after this change all get it. */
const ICON = `<link rel="icon" href="/demo-icon" type="image/png" sizes="32x32">`;

export function withDemoIcon(source: string) {
  let html = source.replace(/<link\b[^>]*\brel=["'](?:shortcut icon|icon|apple-touch-icon)["'][^>]*>\s*/gi, "");
  if (/<base\s+[^>]*>/i.test(html)) return html.replace(/(<base\s+[^>]*>)/i, `$1\n  ${ICON}`);
  if (/<head[^>]*>/i.test(html)) return html.replace(/(<head[^>]*>)/i, `$1\n  ${ICON}`);
  return `<head>\n  ${ICON}\n</head>\n${html}`;
}

/** A demo folder's index.html as served at /demo/<slug>: a base tag so its style.css, script.js and pictures resolve. */
export function renderDemoHtml(source: string, slug: string) {
  const base = `<base href="/demo/${slug}/">`;
  let html = source;
  if (/<head[^>]*>/i.test(html)) html = /<base\s+[^>]*>/i.test(html) ? html.replace(/<base\s+[^>]*>/i, base) : html.replace(/(<head[^>]*>)/i, `$1\n  ${base}`);
  else html = `<head>\n  ${base}\n</head>\n${html}`;
  return withDemoIcon(html);
}
