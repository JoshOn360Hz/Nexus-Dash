import { SyncStatus } from "../components/SyncStatus";
import { Lightbulb, Sun } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Action, Device } from "../../shared/contracts";
import { Toggle } from "../components/Toggle";
import { api } from "../lib/api";
import { tint } from "./colour";
import { ColourPicker } from "./ColourPicker";

export function Light({
  colours,
  saveColours,
  d,
  notify,
}: {
  colours: string[];
  saveColours: (c: string[]) => Promise<void>;
  d: Device;
  notify: (msg: string) => void;
}) {
  const [picking, setPicking] = useState(false);
  const level = Number(d.state.Brightness ?? 0),
    h = Number(d.state.Hue ?? 0),
    sat = Number(d.state.Saturation ?? 100);
  const [brightness, setLevel] = useState(level),
    [busy, wait] = useState(false);
  const dragging = useRef(false);
  useEffect(() => {
    if (!dragging.current && !busy) setLevel(level);
  }, [level, busy]);
  const colour = !!d.capabilities.Hue || !!d.capabilities.Saturation;

  async function send(actions: Omit<Action, "id">[]) {
    if (busy) return;
    wait(true);
    try {
      for (const action of actions) {
        const result = await api(
          "devices/" + encodeURIComponent(d.id) + "/actions",
          action,
        );
        if (!["Confirmed", "Syncing"].includes(result.result))
          notify(d.name + " · " + result.key + " " + result.result);
      }
    } catch {
      notify(d.name + " · Request failed");
    } finally {
      wait(false);
    }
  }
  function commit(n: number) {
    dragging.current = false;
    if (n !== level) void send([{ key: "Brightness", value: n }]);
  }

  return (
    <fieldset
      className={"lamp " + (d.state.Power ? "isOn" : "isOff")}
      aria-busy={busy}
      disabled={busy || !d.available}
      style={{ "--lamp": colour ? tint(h, sat) : "var(--a)" } as CSSProperties}
    >
      <div className="lampTop">
        {colour ? (
          <button
            className="swatchButton"
            title="Change colour"
            aria-label={"Colour for " + d.name}
            onClick={() => {
              setPicking(true);
            }}
          >
            <Lightbulb />
          </button>
        ) : (
          <span className="bulb">
            <Lightbulb />
          </span>
        )}
        <strong title={d.name}>
          {d.name}
          <SyncStatus device={d} />
        </strong>
        {!d.available ? (
          <small>Offline</small>
        ) : (
          d.capabilities.Power && (
            <Toggle
              label={d.state.Power ? "On" : "Off"}
              on={!!d.state.Power}
              change={(value) => send([{ key: "Power", value }])}
            />
          )
        )}
      </div>
      <div className="lampBottom">
        {d.capabilities.Brightness && (
          <label
            className="dimmer"
            style={{ "--level": brightness + "%" } as CSSProperties}
          >
            <b />
            <Sun />
            <input
              aria-label={"Brightness for " + d.name}
              type="range"
              min={Number(d.capabilities.Brightness[0])}
              max={Number(d.capabilities.Brightness[1])}
              value={brightness}
              style={{ "--level": brightness + "%" } as CSSProperties}
              onPointerDown={() => (dragging.current = true)}
              onPointerCancel={() => {
                dragging.current = false;
                setLevel(level);
              }}
              onChange={(e) => setLevel(+e.target.value)}
              onPointerUp={(e) => commit(+e.currentTarget.value)}
              onKeyUp={(e) => {
                if (
                  e.key.startsWith("Arrow") ||
                  ["PageUp", "PageDown", "Home", "End"].includes(e.key)
                )
                  commit(+e.currentTarget.value);
              }}
            />
            <span>{brightness}%</span>
          </label>
        )}
      </div>
      {picking && (
        <ColourPicker
          {...{ d, colours, saveColours, send }}
          close={() => setPicking(false)}
        />
      )}{" "}
    </fieldset>
  );
}
