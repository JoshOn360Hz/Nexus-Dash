import { revision } from "./updates.ts";
import type { FastifyInstance } from "fastify";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export function registerAccess(
  app: FastifyInstance,
  origin: string,
  port: number,
  password?: string,
) {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  app.addHook("onRequest", async (r, p) => {
    p.header("X-Content-Type-Options", "nosniff").header(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'",
    );
    if (!r.url.startsWith("/api/")) return;
    p.header("Cache-Control", "no-store");
    if (
      (r.headers.origin && r.headers.origin !== origin) ||
      ((r.method !== "GET" || r.headers.upgrade) &&
        r.headers.origin !== origin) ||
      (!password &&
        ![
          "localhost:" + port,
          "127.0.0.1:" + port,
          new URL(origin).host,
        ].includes(r.headers.host || ""))
    )
      return p.code(403).send({});
    if (password && r.url !== "/api/login" && r.url !== "/api/ping") {
      let session = r.unsignCookie(r.cookies.session || "");
      if (!session.valid || Number(session.value) < Date.now())
        return p.code(401).send({});
    }
  });
  app.setErrorHandler((err: any, _r, p) =>
    p
      .code(err instanceof z.ZodError ? 400 : err.statusCode || 502)
      .send({ error: "Request failed" }),
  );
  app.get("/api/ping", async () => ({ ok: true, revision }));
  app.post(
    "/api/login",
    { config: { rateLimit: { max: 6, timeWindow: "1 minute" } } },
    async (r, p) => {
      if (
        !password ||
        !timingSafeEqual(
          hash(password),
          hash(z.object({ password: z.string() }).parse(r.body).password),
        )
      )
        return p.code(401).send({});
      p.setCookie("session", String(Date.now() + 2592000000), {
        signed: true,
        httpOnly: true,
        secure: origin.startsWith("https:"),
        sameSite: "strict",
        path: "/",
        maxAge: 2592000,
      });
      return { ok: true };
    },
  );
}
