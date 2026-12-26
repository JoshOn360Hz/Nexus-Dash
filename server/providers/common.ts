import type { Action, Device } from "../../shared/contracts.ts";

export async function request(
  url: string,
  token = "",
  body?: unknown,
  method = "POST",
  extra = {},
) {
  let r = await fetch(url, {
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...extra,
    },
    ...(body !== undefined ? { body: JSON.stringify(body), method } : {}),
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw Error("Provider unavailable");
  const text = await r.text();
  return text.trim() ? JSON.parse(text) : {};
}
export type Adapter = {
  name: string;
  enabled: boolean;
  interval: number;
  read: () => Promise<Device[]>;
  write: (d: Device, a: Action) => Promise<unknown>;
};
export function device(
  provider: string,
  id: string,
  name: string,
  kind: string,
): Device {
  return {
    provider,
    id: provider + "-" + id,
    name,
    kind,
    room: "Home",
    state: {},
    capabilities: {},
    available: true,
    updatedAt: Date.now(),
  };
}
export const toggle = [false, true];
