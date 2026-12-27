import { SyncStatus } from "../components/SyncStatus";
import {
  DoorOpen,
  Fan,
  RefreshCw,
  Snowflake,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import { useState, type CSSProperties } from "react";
import type { Device, Snapshot, Value } from "../../shared/contracts";
import { Choice } from "../components/Choice";
import { Toggle } from "../components/Toggle";
import { api } from "../lib/api";
import { Thermostat } from "./Thermostat";

export function Climate({
  s,
  sendClimate,
  notify,
  rooms,
  add,
}: {
  add: () => void;
  s: Snapshot;
  sendClimate: (device: Device, key: string, value: Value) => void;
  notify: (msg: string) => void;
  rooms: () => void;
}) {
  const ds = s.devices
    .filter((d) => d.kind === "climate" || d.kind === "fan")
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
  const [id, select] = useState(""),
    [busy, wait] = useState(false),
    [autoHeat, heat] = useState(false);
  const d = ds.find((d) => d.id === id) ?? ds[0];
  if (!d)
    return (
      <div className="empty">
        <Thermometer />
        <h2>No climate devices visible</h2>
        <button onClick={rooms}>
          <DoorOpen />
          Manage rooms
        </button>
        <button onClick={add}>Set up purifier</button>
      </div>
    );
  const c = d.capabilities,
    v = d.state,
    mode = String(v.Mode);
  const modes: Record<string, string> =
    d.kind === "fan"
      ? { "0": "Manual", "1": "Auto" }
      : c.CoolingThresholdTemperature
        ? { "0": "Auto", "1": "Heat", "2": "Cool" }
        : { "0": "Off", "1": "Heat", "2": "Cool", "3": "Auto" };
  const pretty = (x: string) =>
    modes[x] || x.replaceAll("_", " ").replace(/^./, (t) => t.toUpperCase());
  const auto =
    pretty(mode) === "Auto" &&
    c.CoolingThresholdTemperature &&
    c.HeatingThresholdTemperature;
  const warm = pretty(mode) === "Heat" || (auto && autoHeat);
  const field =
    d.kind === "fan" && c.Speed
      ? "Speed"
      : c.Target
        ? "Target"
        : warm && c.HeatingThresholdTemperature
          ? "HeatingThresholdTemperature"
          : c.CoolingThresholdTemperature
            ? "CoolingThresholdTemperature"
            : "HeatingThresholdTemperature";
  const disabled = busy || !d.available;
  const purifierOff = d.provider === "SB" && !v.Power;
  async function send(key: string, value: Value) {
    if (disabled) return;
    if (d.provider === "HB" && d.kind === "climate")
      return sendClimate(d, key, value);
    wait(true);
    try {
      let r = await api("devices/" + encodeURIComponent(d.id) + "/actions", {
        key,
        value,
      });
      if (!["Confirmed", "Syncing"].includes(r.result))
        notify(d.name + " · " + key + " " + r.result);
    } catch {
      notify("Could not reach " + d.name);
    } finally {
      wait(false);
    }
  }
  return (
    <div
      className="climateDesk"
      style={
        {
          "--temp": d.kind === "fan" ? "#96e2c4" : warm ? "#ffb681" : "#92d3ff",
        } as CSSProperties
      }
    >
      <div className="equipment">
        {ds.map((item) => {
          const fan = item.kind === "fan",
            reading = fan ? item.state["Air quality"] : item.state.Current;
          return (
            <button
              key={item.id}
              aria-pressed={item.id === d.id}
              onClick={() => select(item.id)}
            >
              <span className="unitName">
                {fan ? <Fan /> : <Snowflake />}
                {item.name}
                <i
                  className={item.available && item.state.Power ? "live" : ""}
                />
              </span>
              <span className="reading">
                <strong>
                  {reading ?? "—"}
                  {!fan && reading != null ? "°" : ""}
                </strong>
                <span>
                  {fan
                    ? item.provider === "SB"
                      ? "PM2.5 · µg/m³"
                      : "Air quality"
                    : "Room temperature"}
                  <small>
                    {item.available
                      ? item.state.Power
                        ? "On"
                        : "Off"
                      : "Offline"}
                  </small>
                </span>
              </span>
            </button>
          );
        })}
        {!ds.some((x) => x.kind === "fan") && (
          <button className="addFan" onClick={add}>
            <Fan />
            {s.health.SB === "Unavailable"
              ? "Reconnect air purifier"
              : "Set up air purifier"}
          </button>
        )}
      </div>
      {!c[field] && (
        <div key={"dial-" + d.id} className="setpoint">
          <Fan />
          <h2>{d.name}</h2>
        </div>
      )}
      {c[field] && (
        <div key={"dial-" + d.id} className="setpoint">
          {auto && (
            <div className="segments">
              <button aria-pressed={!autoHeat} onClick={() => heat(false)}>
                Cool
              </button>
              <button aria-pressed={autoHeat} onClick={() => heat(true)}>
                Heat
              </button>
            </div>
          )}
          <Thermostat
            key={d.id + field}
            device={d}
            busy={disabled || purifierOff}
            send={send}
            field={field}
          />
        </div>
      )}
      <fieldset
        key={"controls-" + d.id}
        disabled={disabled}
        className="climateModes"
        aria-busy={busy}
      >
        <div className="unitPower">
          <h2>
            <span>{d.name}</span>
            <SyncStatus device={d} />
          </h2>
          {c.Power && (
            <Toggle
              label={v.Power ? "On" : "Off"}
              on={!!v.Power}
              change={(value) => send("Power", value)}
            />
          )}
        </div>
        {c.Mode?.length > 0 && (
          <div>
            <small>Mode</small>
            <div className="modeButtons">
              {c.Mode.map((x) => {
                const label = pretty(String(x)),
                  Icon =
                    label === "Heat"
                      ? Sun
                      : label === "Cool"
                        ? Snowflake
                        : label === "Auto"
                          ? RefreshCw
                          : Wind;
                return (
                  <button
                    key={String(x)}
                    aria-pressed={String(x) === mode}
                    onClick={() => send("Mode", x)}
                  >
                    <Icon />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {c.Speed && (
          <div>
            <small>
              {purifierOff
                ? "Turn on to adjust speed"
                : d.provider === "SB" && mode !== "Normal"
                  ? "Speed · switches to Normal"
                  : field === "Speed"
                    ? "Manual speed"
                    : "Fan speed"}
            </small>
            {Number(c.Speed[1]) <= 8 ? (
              <div className="modeButtons">
                {Array.from(
                  { length: Number(c.Speed[1]) - Number(c.Speed[0]) + 1 },
                  (_, i) => Number(c.Speed[0]) + i,
                ).map((n) => (
                  <button
                    key={n}
                    disabled={purifierOff}
                    aria-pressed={
                      Number(v.Speed) === n &&
                      (d.provider !== "SB" || mode === "Normal")
                    }
                    onClick={() => send("Speed", n)}
                  >
                    <Fan
                      style={{
                        width: 1 + n * 0.14 + "em",
                        height: 1 + n * 0.14 + "em",
                      }}
                    />
                    {n}
                  </button>
                ))}
              </div>
            ) : (
              <input
                aria-label="Fan speed"
                type="range"
                min={Number(c.Speed[0])}
                max={Number(c.Speed[1])}
                key={String(v.Speed)}
                defaultValue={Number(v.Speed)}
                onPointerUp={(e) => send("Speed", +e.currentTarget.value)}
                onKeyUp={(e) => send("Speed", +e.currentTarget.value)}
              />
            )}
          </div>
        )}
        {c.Fan && (
          <Choice
            title="Fan speed"
            options={c.Fan.map(String)}
            value={String(v.Fan)}
            change={(v) => send("Fan", v)}
          />
        )}
      </fieldset>
    </div>
  );
}
