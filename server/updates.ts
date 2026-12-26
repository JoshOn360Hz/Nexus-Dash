import type { FastifyInstance } from "fastify";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
const data = process.env.NEXUS_DATA;
export const revision = data
  ? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim()
  : undefined;
const request = z.union([
  z.literal("check"),
  z.string().regex(/^[a-f0-9]{40}$/),
]);
async function status() {
  if (!data) return { enabled: false };
  let record;
  try {
    record = JSON.parse(await readFile(join(data, "updates.json"), "utf8"));
  } catch {
    return { enabled: true, current: revision, phase: "Idle", busy: false };
  }
  const active = !["Idle", "Installed", "Failed"].includes(record.phase);
  const expired =
    active &&
    Date.now() - record.updated >
      (record.phase === "Checking" ? 150000 : 15 * 60000);
  return {
    ...record,
    current: revision,
    enabled: true,
    busy: active && !expired,
    ...(expired
      ? { phase: "Failed", error: "Update interrupted. Check again." }
      : {}),
  };
}
export function registerUpdates(app: FastifyInstance) {
  app.get("/api/updates", async () => status());
  app.post(
    "/api/updates",
    { config: { rateLimit: { max: 8, timeWindow: "1 minute" } } },
    async (r, p) => {
      if (!data) return p.code(404).send({});
      const { action } = z.object({ action: request }).parse(r.body);
      const info = await status();
      if (
        info.busy ||
        (action !== "check" && (info.latest !== action || action === revision))
      )
        return p.code(409).send({});
      await promisify(execFile)(
        "systemctl",
        [
          "--user",
          "start",
          "--no-block",
          "nexus-update@" + action + ".service",
        ],
        { timeout: 5000 },
      );
      return { ok: true };
    },
  );
}
