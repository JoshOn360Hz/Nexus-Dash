import { lookup } from "node:dns/promises";
import { request as http } from "node:http";
import { request as https } from "node:https";
import { isIPv4 } from "node:net";

export const privateIP = (host: string) =>
  isIPv4(host) &&
  /^(127\.0\.0\.1$|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
export const localName = (host: string) =>
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.local)?$/i.test(host);
export function pluginURL(id: string, input: string, previous = "") {
  let address = input.trim();
  const bare = !address.includes("://");
  if (bare && (id === "Protect" || id === "HB"))
    address = (id === "Protect" ? "https://" : "http://") + address;
  const url = new URL(address);
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/" ||
    (id === "Protect" && url.protocol !== "https:")
  )
    throw Error("Invalid service address");
  if (
    !privateIP(url.hostname) &&
    url.hostname !== "localhost" &&
    !(["Protect", "HB"].includes(id) && localName(url.hostname)) &&
    address !== previous
  )
    throw Error("Not a local address");
  if (bare && id === "HB" && !address.slice(7).includes(":")) url.port = "8581";
  return url.origin;
}
export async function localAddress(host: string) {
  if (!localName(host) || host === "localhost") return host;
  const records = await lookup(host, { family: 4, all: true });
  const match = records.find(
    (r) => privateIP(r.address) && r.address !== "127.0.0.1",
  );
  if (!match) throw Error("No private IPv4 address");
  return match.address;
}
// Resolve each request once, retaining the original Host and TLS server name.
export async function namedBridge(
  url: URL,
  token: string,
  body: unknown,
  method: string,
  binary = false,
) {
  const ip = await localAddress(url.hostname);
  const send = url.protocol === "https:" ? https : http;
  return new Promise<any>((ok, fail) => {
    const req = send(
      {
        hostname: ip,
        port: url.port || undefined,
        servername: url.hostname,
        path: url.pathname + url.search,
        method: body === undefined ? "GET" : method,
        signal: AbortSignal.timeout(6000),
        agent: false,
        headers: {
          Host: url.host,
          "Content-Type": "application/json",
          ...(token ? { Authorization: "Bearer " + token } : {}),
        },
      },
      (res) => {
        if (!res.statusCode || res.statusCode < 200 || res.statusCode >= 300) {
          res.resume();
          fail(Error("Homebridge unavailable"));
          return;
        }
        if (binary) {
          const chunks: Buffer[] = [];
          let size = 0;
          res.on("data", (chunk: Buffer) => {
            size += chunk.length;
            if (size > 12000000) res.destroy(Error("Response too large"));
            else chunks.push(chunk);
          });
          res.on("error", fail);
          res.on("end", () => ok(Buffer.concat(chunks)));
          return;
        }
        let text = "";
        res.setEncoding("utf8");
        res.on("data", (part) => {
          text += part;
          if (text.length > 12000000) res.destroy(Error("Response too large"));
        });
        res.on("error", fail);
        res.on("end", () => {
          try {
            ok(text.trim() ? JSON.parse(text) : {});
          } catch (e) {
            fail(e);
          }
        });
      },
    );
    req.on("error", fail);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}
