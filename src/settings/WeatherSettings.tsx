import { LocationKeyboard, type LocationField } from "./LocationKeyboard";
import {
  MapPin,
  Search,
  LoaderCircle,
  Crosshair,
  Thermometer,
} from "lucide-react";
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
  const [field, open] = useState<LocationField>();
  const [places, found] = useState<Place[]>([]),
    [query, search] = useState(""),
    [loading, load] = useState(false);
  async function find(term = query) {
    load(true);
    try {
      let results = await api("places?q=" + encodeURIComponent(term));
      found(results);
      if (!results.length) notify("No places found");
    } catch {
      notify("Search unavailable · enter coordinates manually");
    } finally {
      load(false);
    }
  }
  return (
    <div className="weatherPreferences">
      <section>
        <h2>
          <MapPin />
          Location
        </h2>
        <div className="citySearch">
          <span>Find a city</span>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void find();
            }}
          >
            <input
              className="grow"
              aria-label="City"
              inputMode="none"
              maxLength={80}
              onClick={() => open("City")}
              placeholder="Search city or town"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            <button
              aria-label="Search"
              disabled={loading || query.trim().length < 2}
            >
              {loading ? <LoaderCircle className="syncSpinner" /> : <Search />}
            </button>
          </form>
        </div>
        {places.length > 0 ? (
          <div className="placeMatches">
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
            <button onClick={() => found([])}>Cancel</button>
          </div>
        ) : (
          <label>
            Place
            <input
              placeholder="Location name"
              inputMode="none"
              maxLength={80}
              onClick={() => open("Place")}
              value={c.location}
              onChange={(e) => set({ ...c, location: e.target.value })}
            />
          </label>
        )}
      </section>
      <section>
        <h2>
          <Crosshair />
          Coordinates
        </h2>
        {(["lat", "lon"] as const).map((k) => (
          <label key={k}>
            {k === "lat" ? "Latitude" : "Longitude"}
            <input
              readOnly
              inputMode="none"
              value={c[k]}
              onClick={() => open(k === "lat" ? "Latitude" : "Longitude")}
              onKeyDown={(e) => {
                if (e.key === "Enter")
                  open(k === "lat" ? "Latitude" : "Longitude");
              }}
            />
          </label>
        ))}
      </section>
      <section>
        <h2>
          <Thermometer />
          Temperature
        </h2>
        <strong
          aria-hidden="true"
          className="unitSymbol"
          key={String(c.fahrenheit)}
        >
          {c.fahrenheit ? "°F" : "°C"}
        </strong>
        <div className="unitChoice">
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
      </section>
      {field && (
        <LocationKeyboard
          field={field}
          initial={
            field === "City"
              ? query
              : field === "Place"
                ? c.location
                : String(field === "Latitude" ? c.lat : c.lon)
          }
          cancel={() => open(undefined)}
          commit={(value) => {
            open(undefined);
            if (field === "City") {
              search(value);
              void find(value);
            } else if (field === "Place") set({ ...c, location: value });
            else
              set({
                ...c,
                [field === "Latitude" ? "lat" : "lon"]: Number(value),
              });
          }}
        />
      )}
      <small>Location search and forecast by Open-Meteo</small>
    </div>
  );
}
