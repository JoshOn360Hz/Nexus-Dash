import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { keys, plugins, secret, type Plugin } from "../shared/plugins.ts";
import { pluginURL } from "./lan.ts";
import { ProtectError, discover, inspectConsole } from "./protect.ts";
import { createAdapters, request } from "./providers.ts";
import type { createStore } from "./store.ts";
import { seal, unseal } from "./vault.ts";

export function pluginSettings(
  store: ReturnType<typeof createStore>,
  id: Plugin,
) {
  const { get } = store;
  const env = process.env;
  const row = get("plugin:" + id);
  const values: Record<string, string> = row
    ? unseal(id, row.data)
    : Object.fromEntries(plugins[id].fields.map((k) => [k, env[k] || ""]));
  const configured = plugins[id].fields.every((k) => !!values[k]);
  return {
    values,
    configured,
    enabled: configured && (row?.enabled ?? true),
    source: row ? "Display" : configured ? "Environment" : "Not set up",
  };
}
export function registerPlugins(
  app: FastifyInstance,
  store: ReturnType<typeof createStore>,
  activate: (id: Plugin) => void,
) {
  const { put, remove } = store;
  const settings = (id: Plugin) => pluginSettings(store, id);
  const info = (id: Plugin) => {
    const p = settings(id);
    return {
      ...p,
      values: Object.fromEntries(
        Object.entries(p.values).filter(([key, value]) => {
          if (secret(key)) return false;
          if (key === "HB_USER") return true;
          try {
            let url = new URL(value);
            return (
              !url.username &&
              !url.password &&
              !url.search &&
              !url.hash &&
              url.pathname === "/"
            );
          } catch {
            return false;
          }
        }),
      ),
    };
  };
  app.get("/api/plugins", async () =>
    Object.fromEntries(keys.map((k) => [k, info(k)])),
  );
  app.post(
    "/api/plugins",
    { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } },
    async (r) => {
      const { id, op, fields } = z
        .object({
          id: z.enum(keys),
          op: z.enum(["test", "save", "disable", "reset"]),
          fields: z.record(z.string(), z.string().max(4096)).default({}),
        })
        .strict()
        .parse(r.body);
      const prev = settings(id);
      if (op === "reset") {
        remove("plugin:" + id);
        activate(id);
        return { message: "Server defaults restored" };
      }
      const values = { ...prev.values };
      if (op !== "disable") {
        for (const key of plugins[id].fields) {
          if (fields[key] !== undefined && (!secret(key) || fields[key]))
            values[key] = fields[key];
          if (!values[key]?.trim())
            return { error: "Complete all fields before continuing." };
          if (key.endsWith("_URL") || key === "GO2RTC") {
            try {
              values[key] = pluginURL(id, values[key], prev.values[key]);
            } catch {
              return {
                error:
                  id === "Protect"
                    ? "Enter unifi/ or a local HTTPS console address."
                    : id === "HB"
                      ? "Enter homebridge.local or a local server URL."
                      : "Use a private LAN IP and port, including http:// or https://.",
              };
            }
          }
        }
        if (
          plugins[id].fields.some(
            (k) => !secret(k) && values[k] !== prev.values[k],
          ) &&
          plugins[id].fields.some((k) => secret(k) && !fields[k])
        )
          return {
            error: "Enter fresh credentials for the changed address or user.",
          };
      }
      if (id === "Protect" && op !== "disable") {
        try {
          const cert = await inspectConsole(values.PROTECT_URL);
          if (!cert.pin) return { error: "Missing console certificate." };
          if (
            cert.pin !== fields.PIN &&
            cert.pin !== prev.values.PIN &&
            (!cert.trusted || prev.values.PIN)
          )
            return {
              pin: cert.pin,
              error:
                "Compare this SHA-256 fingerprint with the certificate on your console before trusting it.",
            };
          values.PIN = cert.pin;
          const list = await discover(values);
          if (op === "test" || !list.length)
            return list.length
              ? {
                  message:
                    "Found " +
                    list.length +
                    " · " +
                    list.map((x) => x.name).join(", "),
                }
              : {
                  error:
                    "Connected, but no cameras are visible to this API key.",
                };
        } catch (e) {
          return {
            error:
              e instanceof ProtectError
                ? e.message
                : "Cannot reach Protect. Check the console hostname or IP, HTTPS port and local network.",
          };
        }
      }
      if (op === "test") {
        try {
          if (id === "Gateway") {
            const streams = await request(values.GO2RTC + "/api/streams");
            const names = ["cam0", "cam1", "cam2", "cam3"].flatMap((n) => [
              n,
              n + "_low",
            ]);
            const missing = names.filter((n) => !Object.hasOwn(streams, n));
            return missing.length
              ? { error: "Gateway reached. Missing " + missing.join(", ") }
              : { message: "Gateway reached · All eight streams registered" };
          }
          const devices = await createAdapters(values)
            .find((a) => a.name === id)!
            .read();
          return {
            message:
              "Connected · " +
              devices.length +
              (devices.length === 1
                ? " accessory discovered"
                : " accessories discovered"),
          };
        } catch {
          return {
            error:
              "Connection failed. Check the address, credentials and service availability.",
          };
        }
      }
      put("plugin:" + id, { enabled: op === "save", data: seal(id, values) });
      activate(id);
      return { message: op === "save" ? "Plugin enabled" : "Plugin paused" };
    },
  );
}
