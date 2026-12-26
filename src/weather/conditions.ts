import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Moon,
  Snowflake,
  Sun,
} from "lucide-react";
import type { ForecastData } from "../../shared/weather";

export function conditions(
  code?: number,
  day: boolean | number = true,
): [typeof Sun, string] {
  if (code == null) return [CloudSun, "Weather"];
  return code === 0
    ? [day ? Sun : Moon, "Clear"]
    : code < 3
      ? [day ? CloudSun : Moon, "Partly cloudy"]
      : code === 3
        ? [Cloud, "Overcast"]
        : code < 50
          ? [CloudFog, "Fog"]
          : code >= 95
            ? [CloudLightning, "Thunderstorms"]
            : (code >= 71 && code <= 77) || code >= 85
              ? [Snowflake, "Snow"]
              : [CloudRain, "Rain"];
}
export function temp(n?: number) {
  return n == null ? "—" : Math.round(n) + "°";
}
export const hourIndex = (w: ForecastData) =>
  w.hourly.time.findIndex((v: string) => v > w.current.time);
