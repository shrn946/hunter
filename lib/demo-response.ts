/** Generated pages run sandboxed: they can never read this app's cookies or call it as you. */
export const demoResponse = (html: string) =>
  new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "sandbox allow-scripts allow-popups allow-forms",
      "x-robots-tag": "noindex, nofollow",
      "cache-control": "no-store",
    },
  });
