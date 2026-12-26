import { createHmac, randomUUID } from "node:crypto";
import { device, request, toggle, type Adapter } from "./common.ts";

export function switchBot(e: Record<string, string>): Adapter {
  async function sb(path = "", body?: unknown) {
    let t = String(Date.now()),
      nonce = randomUUID(),
      token = e.SB_TOKEN!.trim(),
      sign = createHmac("sha256", e.SB_SECRET!.trim())
        .update(token + t + nonce)
        .digest("base64");
    let r = await request(
      "https://api.switch-bot.com/v1.1/devices" + path,
      "",
      body,
      "POST",
      { Authorization: token, t, nonce, sign },
    );
    if (r.statusCode !== 100) throw Error();
    return r.body;
  }
  const modes = ["Normal", "Auto", "Sleep", "Pet"];
  type Purifier = { deviceType: string; deviceId: string; deviceName: string };
  let list: Purifier[];
  const switchbot: Adapter = {
    name: "SB",
    enabled: !!e.SB_TOKEN,
    interval: 180,
    async read() {
      list ??= (await sb()).deviceList.filter((x: Purifier) =>
        /^Air Purifier( Table)? PM2.5$/.test(x.deviceType),
      );
      return Promise.all(
        list.map(async (x) => {
          let a = await sb("/" + x.deviceId + "/status"),
            d = device("SB", x.deviceId, x.deviceName, "fan");
          d.state = {
            Power: a.power === "ON",
            Mode: modes[a.mode - 1],
            Speed: Number(a.fanGear),
            "Air quality": a.PM25 ?? a.pm25 ?? a.pm ?? "—",
          };
          d.capabilities = { Power: toggle, Mode: modes, Speed: [1, 3] };
          return d;
        }),
      );
    },
    async write(d, a) {
      let mode = a.key === "Speed" ? 1 : modes.indexOf(String(a.value)) + 1;
      return sb("/" + d.id.slice(3) + "/commands", {
        commandType: "command",
        command:
          a.key === "Power" ? (a.value ? "turnOn" : "turnOff") : "setMode",
        parameter:
          a.key === "Power"
            ? "default"
            : mode === 1
              ? {
                  mode,
                  fanGear:
                    a.key === "Speed"
                      ? Number(a.value)
                      : Number(d.state.Speed) || 1,
                }
              : { mode },
      });
    },
  };
  return switchbot;
}
