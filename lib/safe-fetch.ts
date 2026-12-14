// Fetches client websites without ever reaching this computer or a private network.
import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";

const blocked = new net.BlockList();
for (const [ip, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const) blocked.addSubnet(ip, bits, "ipv4");
for (const [ip, bits] of [["::", 128], ["::1", 128], ["64:ff9b::", 96], ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8]] as const) blocked.addSubnet(ip, bits, "ipv6");

export const isPrivate = (ip: string) => blocked.check(ip, net.isIPv6(ip) ? "ipv6" : "ipv4");

/** Checks the address actually being connected to, so a changing DNS answer cannot slip past. */
const safeLookup: net.LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { all: true }, (error, list) => {
    if (!error && (!list.length || list.some((a) => isPrivate(a.address)))) error = new Error("That address is on a private network.");
    if (error) return callback(error, "", 4);
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, l: typeof list) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

function get(url: URL): Promise<{ status: number; location?: string; type: string; body: string }> {
  if (!/^https?:$/.test(url.protocol)) throw new Error("Only web addresses can be read.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isPrivate(host)) throw new Error("That address is on a private network.");
  return new Promise((resolve, reject) => {
    const request = (url.protocol === "https:" ? https : http).get(url, { lookup: safeLookup, signal: AbortSignal.timeout(20_000), headers: { "user-agent": "Mozilla/5.0 (compatible; SiteReader/1.0)", accept: "text/html" } }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (c: Buffer) => {
        size += c.length;
        if (size > 3_000_000) request.destroy(new Error("That page is too large to read."));
        else chunks.push(c);
      });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, location: res.headers.location, type: String(res.headers["content-type"] ?? ""), body: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    request.on("error", reject);
  });
}

export async function fetchPage(address: string) {
  let url = new URL(address);
  for (let hop = 0; hop < 5; hop++) {
    const res = await get(url);
    if (res.status >= 300 && res.status < 400 && res.location) {
      url = new URL(res.location, url);
      continue;
    }
    if (res.status !== 200) throw new Error(`The website answered with status ${res.status}.`);
    if (!res.type.includes("html")) throw new Error("That address is not a web page.");
    return { url, html: res.body };
  }
  throw new Error("The website redirects too many times.");
}
