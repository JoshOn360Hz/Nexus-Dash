type Entity = {
  entity_id: string;
  state: string;
  attributes: {
    friendly_name?: string;
    unit_of_measurement?: string;
    supported_color_modes?: string[];
    brightness?: number;
    hs_color?: number[];
    min_color_temp_kelvin?: number;
    max_color_temp_kelvin?: number;
    color_temp_kelvin?: number;
    hvac_modes?: string[];
    current_temperature?: number;
    supported_features?: number;
    temperature?: number;
    min_temp?: number;
    max_temp?: number;
    fan_modes?: string[];
    fan_mode?: string;
    preset_modes?: string[];
    preset_mode?: string;
    percentage?: number;
  };
};
import { device, request, toggle, type Adapter } from "./common.ts";
export function homeAssistant(e: Record<string, string>): Adapter {
  const ha = (path: string, b?: unknown) =>
    request(e.HA_URL + "/api/" + path, e.HA_TOKEN, b);
  const assistant: Adapter = {
    name: "HA",
    enabled: !!e.HA_TOKEN,
    interval: 3,
    async read() {
      const entities: Entity[] = await ha("states");
      return entities
        .filter((x) =>
          /^(light|climate|fan)\.|^sensor\..*(temperature|pm25|air_quality)/.test(
            x.entity_id,
          ),
        )
        .map((x) => {
          let a = x.attributes,
            k = x.entity_id.split(".")[0],
            d = device("HA", x.entity_id, a.friendly_name || x.entity_id, k),
            s = d.state,
            c = d.capabilities;
          d.available = !["unknown", "unavailable"].includes(x.state);
          if (k === "sensor") {
            s[/temperature/.test(x.entity_id) ? "Current" : "Air quality"] =
              x.state + " " + (a.unit_of_measurement || "");
            return d;
          }
          s.Power = x.state !== "off";
          c.Power = toggle;
          if (k === "light") {
            let modes: string[] = a.supported_color_modes || [];
            if (modes.some((m) => m !== "onoff" && m !== "unknown")) {
              c.Brightness = [1, 100];
              s.Brightness = Math.round(((a.brightness || 0) * 100) / 255);
            }
            if (modes.some((m) => /^(hs|rgb|xy)/.test(m))) {
              c.Hue = [0, 360];
              s.Hue = Math.round(a.hs_color?.[0] || 0);
              c.Saturation = [0, 100];
              s.Saturation = Math.round(a.hs_color?.[1] ?? 100);
            }
            if (modes.includes("color_temp")) {
              c.Kelvin = [
                a.min_color_temp_kelvin || 2000,
                a.max_color_temp_kelvin || 6500,
              ];
              s.Kelvin = a.color_temp_kelvin || c.Kelvin[0];
            }
          }
          if (k === "climate") {
            s.Mode = x.state;
            c.Mode = a.hvac_modes || [];
            if (a.current_temperature != null)
              s.Current = a.current_temperature;
            if (
              (a.supported_features ?? 0) & 1 &&
              a.min_temp != null &&
              a.max_temp != null
            ) {
              s.Target = a.temperature ?? a.min_temp;
              c.Target = [a.min_temp, a.max_temp];
            }
            if (a.fan_modes) {
              c.Fan = a.fan_modes;
              s.Fan = a.fan_mode || "";
            }
          }
          if (k === "fan") {
            if (a.preset_modes) {
              c.Mode = a.preset_modes;
              s.Mode = a.preset_mode || "";
            }
            if ((a.supported_features ?? 0) & 1) {
              c.Speed = [1, 100];
              s.Speed = a.percentage || 0;
            }
          }
          return d;
        });
    },
    async write(d, { key, value: v }) {
      let [service, data]: [string, object] =
        key === "Power"
          ? [v ? "turn_on" : "turn_off", {}]
          : key === "Target"
            ? ["set_temperature", { temperature: v }]
            : key === "Fan"
              ? ["set_fan_mode", { fan_mode: v }]
              : key === "Speed"
                ? ["set_percentage", { percentage: v }]
                : key === "Mode"
                  ? d.kind === "fan"
                    ? ["set_preset_mode", { preset_mode: v }]
                    : ["set_hvac_mode", { hvac_mode: v }]
                  : [
                      "turn_on",
                      key === "Brightness"
                        ? { brightness_pct: v }
                        : key === "Kelvin"
                          ? { color_temp_kelvin: v }
                          : {
                              hs_color: [
                                key === "Hue" ? v : d.state.Hue,
                                key === "Saturation" ? v : d.state.Saturation,
                              ],
                            },
                    ];
      return ha("services/" + d.kind + "/" + service, {
        entity_id: d.id.slice(3),
        ...data,
      });
    },
  };
  return assistant;
}
