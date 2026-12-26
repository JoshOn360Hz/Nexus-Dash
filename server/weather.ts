import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { request } from "./providers/common.ts";
import type { ForecastData } from "../shared/weather.ts";
import type { Config } from "../shared/contracts.ts";
export function registerWeather(
  app: FastifyInstance,
  display: (id: string) => Config,
) {
  app.get<{ Querystring: { q: string } }>("/api/places", async (r) => {
    let q = z.string().trim().min(2).max(90).parse(r.query.q);
    let data = await request(
      "https://geocoding-api.open-meteo.com/v1/search?count=6&name=" +
        encodeURIComponent(q),
    );
    return (data.results || []).map(
      (p: {
        name: string;
        admin1?: string;
        country_code: string;
        latitude: number;
        longitude: number;
      }) => ({
        location: [p.name, p.admin1, p.country_code].filter(Boolean).join(", "),
        lat: p.latitude,
        lon: p.longitude,
      }),
    );
  });
  const cache = new Map<string, { at: number; data: ForecastData }>();
  app.get<{ Querystring: { display: string } }>(
    "/api/weather",
    async (r, p) => {
      let c = display(
        z
          .string()
          .regex(/^[\w-]{1,48}$/)
          .parse(r.query.display || "edge"),
      );
      if (!c.location) return { setup: true };
      let key = [c.lat, c.lon, c.fahrenheit].join(),
        old = cache.get(key);
      if (old && Date.now() - old.at < 900000) return old;
      try {
        let data = await request(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
            c.lat +
            "&longitude=" +
            c.lon +
            "&temperature_unit=" +
            (c.fahrenheit ? "fahrenheit" : "celsius") +
            "&timezone=auto&current=temperature_2m,weather_code,is_day,relative_humidity_2m,apparent_temperature,wind_speed_10m&hourly=is_day,temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset",
        );
        let result = { data, at: Date.now() };
        if (cache.size > 50) cache.clear();
        cache.set(key, result);
        return result;
      } catch {
        if (old) return { ...old, stale: true };
        return p.code(503).send({});
      }
    },
  );
}
