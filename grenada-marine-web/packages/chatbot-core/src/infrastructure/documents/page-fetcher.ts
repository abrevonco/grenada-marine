import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { ChatbotError } from "../../domain/errors";
import type { PageFetcher } from "../../domain/ports";

const MAX_BYTES = 3 * 1024 * 1024;

/** True for loopback, private, link-local, CGNAT, multicast and reserved ranges. */
export function isPrivateAddress(ip: string): boolean {
  if (isIP(ip) === 6) {
    const v = ip.toLowerCase();
    if (v === "::" || v === "::1") return true;
    if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
    return /^(fc|fd|fe[89ab]|ff)/.test(v);
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

/**
 * Fetches public pages for website ingestion. Because the URL comes from a
 * tenant, every hop (including redirects) is checked so the server cannot be
 * used to reach internal addresses, unless `allowPrivateNetworks` is set for
 * local development (e.g. ingesting http://localhost:3000).
 */
export function createPageFetcher(opts: { allowPrivateNetworks?: boolean; userAgent?: string; timeoutMs?: number } = {}): PageFetcher {
  async function assertPublic(url: URL) {
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new ChatbotError("bad_request", "Only http and https URLs can be ingested.");
    }
    if (opts.allowPrivateNetworks) return;
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address);
    if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
      throw new ChatbotError("bad_request", `${url.hostname} resolves to a private network address and cannot be ingested.`);
    }
  }

  return {
    async fetch(rawUrl, signal) {
      let url = new URL(rawUrl);
      for (let hop = 0; hop < 5; hop++) {
        await assertPublic(url);
        const res = await fetch(url, {
          redirect: "manual",
          headers: { "user-agent": opts.userAgent ?? "AbrevonKnowledgeBot/1.0 (+website ingestion)", accept: "text/html,text/plain;q=0.9,*/*;q=0.1" },
          signal: AbortSignal.any([AbortSignal.timeout(opts.timeoutMs ?? 15_000), ...(signal ? [signal] : [])]),
        });
        if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
          url = new URL(res.headers.get("location")!, url);
          await res.body?.cancel();
          continue;
        }
        const contentType = res.headers.get("content-type") ?? "";
        const reader = res.body?.getReader();
        const parts: Uint8Array[] = [];
        let size = 0;
        while (reader) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_BYTES) {
            await reader.cancel();
            throw new ChatbotError("payload_too_large", `${url} is larger than ${MAX_BYTES / 1024 / 1024} MB.`);
          }
          parts.push(value);
        }
        const body = new TextDecoder().decode(Buffer.concat(parts));
        return { url: url.toString(), status: res.status, contentType, body };
      }
      throw new ChatbotError("bad_request", `Too many redirects for ${rawUrl}.`);
    },
  };
}
