/**
 * Hostinger allows 500 new database connections an hour per user. Prisma's default pool
 * (twice the processor cores) can use that up quickly, so keep it small.
 */
export function limited(url: string | undefined) {
  if (!url || url.includes("connection_limit=")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}connection_limit=3&pool_timeout=30`;
}
