import { randomBytes, X509Certificate } from "node:crypto";
import { networkInterfaces } from "node:os";
import Fastify, { type FastifyInstance } from "fastify";
import { privateIP } from "./lan.ts";
import {
  keys,
  plugins,
  labels,
  secret,
  type Plugin,
} from "../shared/plugins.ts";

function page(title: string, body: string) {
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    title +
    "</title><style>body{color:#fafafa;background:#131720;font:17px system-ui;margin:8vh auto;padding:0 6vw;max-width:420px}h1{font-size:28px}p{color:#bdc6d6;line-height:1.5}input,button{box-sizing:border-box;width:100%;padding:16px;border:1px solid #ffffff20;border-radius:15px;color:inherit;background:#222734;font:inherit;margin:8px 0 20px}button{background:#a8d6ff;color:#121721;font-weight:650}</style><h1>" +
    title +
    "</h1>" +
    body +
    "</html>"
  );
}
function form(id: Plugin) {
  return page(
    plugins[id].name,
    '<p>Enter the details you want to send. Blank fields stay unchanged. Review and enable on the display.</p><form method="post" autocomplete="off">' +
      plugins[id].fields
        .map(
          (k) =>
            "<label>" +
            labels[k] +
            '<input autocapitalize="none" spellcheck="false" type="' +
            (secret(k) ? "password" : "text") +
            '" name="' +
            k +
            '"></label>',
        )
        .join("") +
      "<button>Send to display</button></form>",
  );
}
export function registerPhoneSetup(
  app: FastifyInstance,
  address = () =>
    Object.values(networkInterfaces())
      .flat()
      .find((i) => i && !i.internal && privateIP(i.address))?.address,
) {
  let active:
    | { key: string; stop: () => void; fields?: Record<string, string> }
    | undefined;
  let starting = false;
  app.addHook("onClose", async () => active?.stop());
  app.post(
    "/api/phone",
    { config: { rateLimit: { max: 150, timeWindow: "1 minute" } } },
    async (req, reply) => {
      if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.ip))
        return reply.code(403).send({});
      const { op, id, key } = req.body as {
        op: string;
        id: Plugin;
        key: string;
      };
      if (op !== "start") {
        if (!active || active.key !== key) return { expired: true };
        const fields = active.fields;
        if (op === "cancel" || fields) active.stop();
        return { fields };
      }
      const ip = address();
      if (!ip || !keys.includes(id) || starting)
        return reply.code(409).send({});
      starting = true;
      try {
        active?.stop();
        const { generate } = await import("selfsigned");
        const cert = await generate([{ name: "commonName", value: ip }], {
          algorithm: "sha256",
          keySize: 2048,
          notAfterDate: new Date(Date.now() + 86400000),
          extensions: [{ name: "subjectAltName", altNames: [{ type: 7, ip }] }],
        });
        const phone = Fastify({
          https: { key: cert.private, cert: cert.cert },
          bodyLimit: 32768,
          forceCloseConnections: true,
          requestTimeout: 15000,
        });
        const path = "/" + randomBytes(24).toString("base64url");
        const token = randomBytes(24).toString("hex");
        let origin = "";
        phone.addContentTypeParser(
          "application/x-www-form-urlencoded",
          { parseAs: "string" },
          (_r, body, done) => done(null, new URLSearchParams(String(body))),
        );
        phone.addHook("onRequest", async (r, p) => {
          p.header("Cache-Control", "no-store")
            .header("Referrer-Policy", "same-origin")
            .header(
              "Content-Security-Policy",
              "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
            );
          if (
            "https://" + r.headers.host !== origin ||
            (r.method === "POST" && r.headers.origin !== origin)
          )
            return p.code(403).send();
        });
        phone.get(path, async (_, p) => p.type("text/html").send(form(id)));
        phone.post(path, async (r, p) => {
          if (
            !active ||
            active.key !== token ||
            active.fields ||
            !(r.body instanceof URLSearchParams)
          )
            return p.code(410).send();
          const params = r.body;
          const values = Object.fromEntries(
            plugins[id].fields
              .map((k) => [k, params.get(k)] as const)
              .filter(([, v]) => v),
          ) as Record<string, string>;
          if (!Object.keys(values).length)
            return p.type("text/html").send(form(id));
          active.fields = values;
          return p
            .type("text/html")
            .send(
              page(
                "Details sent",
                "<p>Review the settings on your display. You can close this tab.</p>",
              ),
            );
        });
        origin = await phone.listen({ host: ip, port: 0 });
        function stop() {
          clearTimeout(timer);
          if (active?.key === token) active = undefined;
          void phone.close();
        }
        const timer = setTimeout(stop, 180000);
        active = { key: token, stop };
        return {
          key: token,
          url: origin + path,
          fingerprint: new X509Certificate(cert.cert).fingerprint256,
        };
      } finally {
        starting = false;
      }
    },
  );
}
