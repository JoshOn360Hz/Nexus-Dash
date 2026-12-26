import {
  Calendar,
  Cctv,
  ChevronRight,
  CloudSun,
  Fan,
  Lightbulb,
  Snowflake,
  Sun,
  Sunset,
  Thermometer,
  Wind,
} from "lucide-react";
import type { Face, Snapshot } from "../../shared/contracts";
import type { WeatherState } from "../../shared/weather";
import { conditions, hourIndex, temp } from "../weather/conditions";

export type WidgetProps = {
  f: Face;
  s: Snapshot;
  w: WeatherState;
  go: (p: string) => void;
  online: boolean;
};
type WidgetData = Omit<WidgetProps, "f" | "go"> & { name: string };
export function widgetDetails({ name, s, w, online }: WidgetData) {
  let ds = s.devices.filter((x) => x.available && online),
    light = ds.filter((d) => d.kind === "light"),
    get = (key: string, kind?: string) =>
      ds.find((d) => (!kind || d.kind === kind) && d.state[key] != null)?.state[
        key
      ],
    power = (k: string) =>
      get("Power", k) == null ? "—" : get("Power", k) ? "On" : "Off";
  let data = w?.data,
    [Icon, desc] = conditions(data?.current.weather_code, data?.current.is_day),
    daily = data?.daily;
  let map: Record<string, [typeof Sun, string, string, unknown]> = {
    Weather: [
      Icon,
      "Weather",
      data ? desc : "Weather",
      temp(data?.current.temperature_2m),
    ],
    "Next hour": [
      CloudSun,
      "Weather",
      name,
      temp(data?.hourly.temperature_2m[hourIndex(data)]),
    ],
    Lights: [
      Lightbulb,
      "Lights",
      name,
      light.length ? light.filter((d) => d.state.Power).length + " on" : "—",
    ],
    Security: [Cctv, "Security", name, "Cameras"],
    Climate: [Snowflake, "Climate", name, power("climate")],
    Purifier: [Fan, "Climate", name, power("fan")],
    "Room temperature": [Thermometer, "Climate", name, get("Current")],
    "Air quality": [Wind, "Climate", name, get(name)],
    Date: [Calendar, "Faces", name, new Date().toLocaleDateString()],
    "Sunrise & sunset": [
      Sunset,
      "Weather",
      name,
      daily && daily.sunrise[0].slice(-5) + " / " + daily.sunset[0].slice(-5),
    ],
  };
  if (!map[name]) return null;
  let [I, page, label, v] = map[name];
  let missing = v == null || v === "—",
    setup = page === "Weather" && w?.setup;
  const caption =
    missing || name === "Security"
      ? setup
        ? "Choose location"
        : name === "Security"
          ? s.cameras?.length
            ? s.cameras.length + " cameras"
            : s.health.Gateway === "Configured"
              ? "4 cameras"
              : "Not connected"
          : "Unavailable"
      : label;
  return {
    Icon: I,
    page,
    setup,
    caption,
    value: missing || name === "Security" ? name : String(v),
    daily,
  };
}
export function Widget({ go, ...props }: WidgetData & Pick<WidgetProps, "go">) {
  const info = widgetDetails(props);
  if (!info) return null;
  const { name, w } = props;
  const { Icon: I, page, setup, caption, value, daily } = info;
  return (
    <button
      className={"widget " + (name === "Weather" ? "weather" : "")}
      onClick={() => go(setup ? "Weather" : page)}
    >
      <span className="glyph">
        <I />
      </span>
      <div>
        <small>{caption}</small>
        <strong>{value}</strong>
      </div>
      {name === "Weather" && daily && w?.data ? (
        <small>
          {w.stale ? "Stale · " : ""}H {temp(daily.temperature_2m_max[0])} · L{" "}
          {temp(daily.temperature_2m_min[0])}
        </small>
      ) : null}
      <ChevronRight className="arrow" />
    </button>
  );
}
