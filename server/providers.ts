import type { Device } from "../shared/contracts.ts";
import { homeAssistant } from "./providers/homeAssistant.ts";
import { homebridge } from "./providers/homebridge.ts";
import { switchBot } from "./providers/switchBot.ts";

export { request } from "./providers/common.ts";
export function createAdapters(e: Record<string, string>) {
  return [homeAssistant(e), homebridge(e), switchBot(e)];
}
export function mapDevice(d: Device) {
  let rooms = JSON.parse(process.env.ROOMS || "{}");
  d.room = rooms[d.id] || "Home";
  return d;
}
