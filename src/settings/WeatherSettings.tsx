import { MapPin, Search } from "lucide-react";
import { useState } from "react";
import type { Config } from "../../shared/contracts";
import { api } from "../lib/api";
import type { Notify, SettingsProps } from "./settingsTypes";

export function WeatherSettings({
  c,
  set,
  notify,
}: SettingsProps & { notify: Notify }) {
  type Place = Pick<Config, "lat" | "lon" | "location">;
  const [places, found] = useState<Place[]>([]),
    [query, search] = useState(""),
    [loading, load] = useState(false);
  async function find() {
    load(true);
    try {
      let results = await api("places?q=" + encodeURIComponent(query));
      found(results);
      if (!results.length) notify("No places found");
    } catch {
      notify("Search unavailable · enter coordinates below");
    } finally {
      load(false);
    }
  }
  return (
    <div className="stack">
      <h2>Local weather</h2>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void find();
        }}
      >
        <input
          className="grow"
          aria-label="City"
          placeholder="Search city or town"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <button disabled={loading || query.trim().length < 2}>
          <Search />
          {loading ? "Searching…" : "Search"}
        </button>
      </form>
      {places.map((x, i) => (
        <button
          key={i}
          onClick={() => {
            set({ ...c, ...x });
            found([]);
            search("");
          }}
        >
          <MapPin />
          {x.location}
        </button>
      ))}
      <div className="setting">
        Temperature
        <div className="segments">
          {["Celsius", "Fahrenheit"].map((x, i) => (
            <button
              key={x}
              aria-pressed={c.fahrenheit === !!i}
              onClick={() => set({ ...c, fahrenheit: !!i })}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="row">
        <label>
          Place
          <input
            placeholder="Location name"
            value={c.location}
            onChange={(e) => set({ ...c, location: e.target.value })}
          />
        </label>
        {(["lat", "lon"] as const).map((k) => (
          <label key={k}>
            {k === "lat" ? "Latitude" : "Longitude"}
            <input
              key={String(c.location) + k}
              type="number"
              step="any"
              defaultValue={c[k]}
              onChange={(e) => set({ ...c, [k]: Number(e.target.value) })}
            />
          </label>
        ))}
      </div>
      <small>Location search and forecast by Open-Meteo</small>
    </div>
  );
}
