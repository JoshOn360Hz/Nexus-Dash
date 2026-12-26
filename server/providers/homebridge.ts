import type { Service } from "../doorbells.ts";
import type { Value } from "../../shared/contracts.ts";
type Properties = {
  perms?: string[];
  minValue?: number;
  maxValue?: number;
  validValues?: Value[];
};
type Characteristic = Properties & {
  type: string;
  value?: Value;
  canWrite?: boolean;
  props?: Properties;
};
type Accessory = Service & {
  uniqueId: string;
  type: string;
  displayName: string;
  serviceName?: string;
  values?: Record<string, Value>;
  serviceCharacteristics?: Characteristic[];
  characteristics?: Characteristic[];
};
import { localName, namedBridge } from "../lan.ts";
import { device, request, toggle, type Adapter } from "./common.ts";
export function homebridge(
  e: Record<string, string>,
  observe?: (url: string, jwt: string, rows: Service[]) => void,
): Adapter {
  const bridgeRequest = (
    url: string,
    token: string,
    body?: unknown,
    method = "POST",
  ) =>
    localName(new URL(url).hostname)
      ? namedBridge(new URL(url), token, body, method)
      : request(url, token, body, method);
  let jwt = "";
  const hb = (path: string, b?: unknown) =>
    bridgeRequest(e.HB_URL + "/api/accessories" + path, jwt, b, "PUT");
  const names: Record<string, string> = {
    On: "Power",
    Active: "Power",
    TargetTemperature: "Target",
    CurrentTemperature: "Current",
    RotationSpeed: "Speed",
    TargetHeatingCoolingState: "Mode",
    TargetHeaterCoolerState: "Mode",
    ColorTemperature: "Mired",
    PM2_5Density: "Air quality",
  };
  const characteristics = (x: Accessory): Characteristic[] =>
    [x.serviceCharacteristics, x.characteristics].find(Array.isArray) ?? [];
  const bridge: Adapter = {
    name: "HB",
    enabled: !!e.HB_URL,
    interval: 3,
    async read() {
      if (!jwt)
        jwt = (
          await bridgeRequest(e.HB_URL + "/api/auth/login", "", {
            username: e.HB_USER,
            password: e.HB_PASSWORD,
          })
        ).access_token;
      const rows: Accessory[] = await hb("").catch((err) => {
        jwt = "";
        throw err;
      });
      observe?.(e.HB_URL, jwt, rows);
      return rows
        .filter((x) =>
          [
            "Lightbulb",
            "Thermostat",
            "HeaterCooler",
            "Fan",
            "Fanv2",
            "AirPurifier",
            "TemperatureSensor",
            "AirQualitySensor",
          ].includes(x.type),
        )
        .map((x) => {
          let d = device(
            "HB",
            x.uniqueId,
            x.serviceName || x.displayName,
            x.type === "Lightbulb"
              ? "light"
              : /Thermo|Cooler/.test(x.type)
                ? "climate"
                : "fan",
          );
          for (let a of characteristics(x)) {
            let k = names[a.type] || a.type,
              p = a.props || a;
            if (
              ![
                "Power",
                "Brightness",
                "Hue",
                "Saturation",
                "Target",
                "Current",
                "Speed",
                "Mode",
                "Mired",
                "Air quality",
                "CoolingThresholdTemperature",
                "HeatingThresholdTemperature",
              ].includes(k)
            )
              continue;
            const value = a.value ?? x.values?.[a.type];
            if (value == null) continue;
            d.state[k] =
              k === "Power"
                ? Boolean(Number(value))
                : p.validValues?.length
                  ? String(value)
                  : value;
            if (a.canWrite || p.perms?.includes("pw")) {
              if (k === "Power") d.capabilities[k] = toggle;
              else if (p.validValues?.length)
                d.capabilities[k] = p.validValues.map(String);
              else if (p.minValue != null && p.maxValue != null)
                d.capabilities[k] = [p.minValue, p.maxValue];
            }
          }
          return d;
        });
    },
    async write(d, a) {
      let id = encodeURIComponent(d.id.slice(3)),
        x = await hb("/" + id),
        type = characteristics(x).find(
          (c) => (names[c.type] || c.type) === a.key,
        )?.type;
      if (!type) throw Error();
      return hb("/" + id, {
        characteristicType: type,
        value: type === "On" ? a.value : Number(a.value),
      });
    },
  };
  return bridge;
}
