import { test } from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { request } from "node:https";
import { registerPhoneSetup } from "../server/phoneSetup.ts";
test("phone setup accepts one submission and only releases it to its display", async (t) => {
  const app = Fastify();
  registerPhoneSetup(app, () => "127.0.0.1");
  t.after(() => app.close());
  const call = async (payload) =>
    (await app.inject({ method: "POST", url: "/api/phone", payload })).json();
  const { url, key, fingerprint } = await call({ op: "start", id: "HB" });
  assert.ok(url);
  function send(origin) {
    return new Promise((resolve, reject) => {
      const r = request(
        url,
        {
          method: "POST",
          agent: false,
          rejectUnauthorized: false,
          headers: {
            origin,
            "content-type": "application/x-www-form-urlencoded",
          },
        },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      r.on("error", reject);
      r.on("socket", (socket) =>
        socket.on("secureConnect", () => {
          assert.equal(socket.getPeerCertificate().fingerprint256, fingerprint);
          r.end("HB_PASSWORD=example&HA_TOKEN=ignore");
        }),
      );
    });
  }
  const origin = new URL(url).origin;
  assert.equal(await send("https://example.com"), 403);
  assert.equal(await send(origin), 200);
  assert.equal(await send(origin), 410);
  assert.deepEqual(await call({ op: "poll", key: "wrong" }), { expired: true });
  assert.deepEqual(await call({ op: "poll", key }), {
    fields: { HB_PASSWORD: "example" },
  });
  assert.deepEqual(await call({ op: "poll", key }), { expired: true });
  const next = await call({ op: "start", id: "SB" });
  await call({ op: "cancel", key: next.key });
  assert.deepEqual(await call({ op: "poll", key: next.key }), {
    expired: true,
  });
});
