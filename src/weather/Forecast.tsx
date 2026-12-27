import {
  ChevronRight,
  CloudSun,
  Droplet,
  Droplets,
  MapPin,
  RefreshCw,
  Sunset,
  Wind,
} from "lucide-react";
import { useState } from "react";
import type { WeatherState } from "../../shared/weather";
import { conditions, hourIndex, temp } from "./conditions";

export function Forecast({
  w,
  setup,
  retry,
  location,
}: {
  w: WeatherState;
  setup: () => void;
  retry: () => void;
  location: string;
}) {
  const [day, chooseDay] = useState(0);
  const d = w?.data;
  if (!d || !w)
    return (
      <div className="empty">
        <CloudSun />
        <h2>{w?.setup ? "Your local forecast" : "Weather unavailable"}</h2>
        <p>
          {w?.setup
            ? "Choose a city to see current conditions and a seven-day forecast."
            : "Check your connection or change your location."}
        </p>
        <div className="row">
          <button onClick={setup}>
            {w?.setup ? "Choose location" : "Location & units"} <ChevronRight />
          </button>
          {!w?.setup && <button onClick={retry}>Retry</button>}
        </div>
      </div>
    );
  const h = d.hourly,
    b = d.daily,
    now = d.current;
  const [Icon, label] = conditions(now.weather_code, now.is_day);

  const start =
    day === 0
      ? hourIndex(d)
      : h.time.findIndex((x: string) => x.startsWith(b.time[day] + "T00"));
  const indices = Array.from(
    { length: 8 },
    (_, i) => start + i * (day ? 3 : 1),
  ).filter((i) => h.time[i]);
  const values = indices.map((i) => h.temperature_2m[i] as number);
  const lo = Math.min(...values),
    spread = Math.max(1, Math.max(...values) - lo);
  const min = Math.min(...b.temperature_2m_min),
    max = Math.max(...b.temperature_2m_max);
  const days = b.time.map((iso: string, i: number) =>
    !i
      ? "Today"
      : new Date(iso + "T12:00").toLocaleDateString("en", { weekday: "long" }),
  );
  const points = values.map((v, i) => [
    100 * i + 50,
    78 - (56 * (v - lo)) / spread,
  ]);
  const line = points
    .map(([x, y], i) =>
      !i
        ? "M" + x + " " + y
        : "C" +
          (x - 50) +
          " " +
          points[i - 1][1] +
          " " +
          (x - 50) +
          " " +
          y +
          " " +
          x +
          " " +
          y,
    )
    .join(" ");
  return (
    <div className="weatherDesk">
      <section className={"skyCard " + (!now.is_day ? "dusk" : "")}>
        <button
          className="city"
          aria-label="Location & units"
          title={location}
          onClick={setup}
        >
          <MapPin />
          <span>{location.split(",")[0]}</span>
          <ChevronRight />
        </button>
        <div className="outlook">
          <div>
            <strong>
              {temp(now.temperature_2m)}
              <sup>{d.current_units.temperature_2m.slice(-1)}</sup>
            </strong>
            <h2>{label}</h2>
          </div>
          <Icon />
        </div>
        <div className="feels">
          Feels like {temp(now.apparent_temperature)}{" "}
          <span>
            ↑ {temp(b.temperature_2m_max[0])} &nbsp; ↓{" "}
            {temp(b.temperature_2m_min[0])}
          </span>
        </div>
        <div className="readings">
          <div>
            <Wind />
            Wind
            <strong>
              {now.wind_speed_10m ?? "—"} {d.current_units.wind_speed_10m}
            </strong>
          </div>
          <div>
            <Droplets />
            Humidity<strong>{now.relative_humidity_2m ?? "—"}%</strong>
          </div>
          <div>
            <Sunset />
            Sunset<strong>{b.sunset[0].slice(-5)}</strong>
          </div>
        </div>
      </section>
      <section className="hours">
        <div className="wxHead">
          <h2>{day ? days[day] + " forecast" : "Next 8 hours"}</h2>
          <button aria-label="Refresh forecast" onClick={retry}>
            <RefreshCw />
            {w.stale ? "Stale · Retry" : "Updated"}{" "}
            {new Date(w.at).toLocaleTimeString("en-GB", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </button>
        </div>
        <div className="hourStrip">
          {indices.map((k) => {
            let [I, desc] = conditions(h.weather_code[k], h.is_day?.[k]);
            return (
              <div key={k}>
                <small>{h.time[k].slice(-5)}</small>
                <I aria-label={desc} />
                <strong>{temp(h.temperature_2m[k])}</strong>
              </div>
            );
          })}
        </div>
        <div className="curve">
          <svg
            preserveAspectRatio="none"
            viewBox={"0 0 " + points.length * 100 + " 100"}
          >
            <defs>
              <linearGradient id="heat" x2="0" y2="1">
                <stop stopColor="var(--plot)" stopOpacity=".23" />
                <stop offset="1" stopColor="var(--plot)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={line + "V100H50Z"} fill="url(#heat)" />
            <path
              pathLength="1"
              d={line}
              fill="none"
              stroke="var(--plot)"
              strokeWidth="3"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {points.map(([x, y], i) => (
            <i
              key={i}
              style={{ left: x / points.length + "%", top: y + "%" }}
            />
          ))}
        </div>
        <div className="hourStrip rain">
          {indices.map((k) => (
            <span key={k}>
              <Droplet />
              {h.precipitation_probability[k] ?? "—"}%
            </span>
          ))}
        </div>
        <div className="wxFoot">
          <span>
            <Droplet />
            Chance of rain
          </span>
          <a href="https://open-meteo.com/" rel="noreferrer" target="_blank">
            Open-Meteo ↗
          </a>
        </div>
      </section>
      <section className="week" aria-label="7-day forecast">
        {days.map((name: string, i: number) => {
          let [I, desc] = conditions(b.weather_code[i]),
            l = b.temperature_2m_min[i],
            r = b.temperature_2m_max[i],
            scale = 100 / Math.max(1, max - min);
          return (
            <button
              key={i}
              aria-pressed={day === i}
              onClick={() => chooseDay(i)}
            >
              <span>{name}</span>
              <I aria-label={desc} />
              <small>{temp(l)}</small>
              <b>
                <i
                  style={{
                    left: (l - min) * scale + "%",
                    width: (r - l) * scale + "%",
                  }}
                />
              </b>
              <strong>{temp(r)}</strong>
            </button>
          );
        })}
      </section>
    </div>
  );
}
