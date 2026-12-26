import {
  ArrowRight,
  ChevronRight,
  DoorClosed,
  HousePlug,
  Lightbulb,
} from "lucide-react";
import { useState } from "react";
import type { Action, Device, Preset, Snapshot } from "../../shared/contracts";
import { plugins, type Plugin } from "../../shared/plugins";
import { Choice } from "../components/Choice";
import { api } from "../lib/api";
import { marks } from "../settings/pluginIcons";
import { Light } from "./Light";
import { LightGroupPower } from "./LightGroupPower";
import { PresetControl } from "./PresetControl";

export function Home({
  colours,
  saveColours,
  rooms,
  connected,
  s,
  notify,
  editing,
  settings,
}: {
  colours: string[];
  saveColours: (c: string[]) => Promise<void>;
  rooms: () => void;
  connected: boolean;
  settings: (id?: Plugin) => void;
  s: Snapshot;
  notify: (msg: string) => void;
  editing: (x: boolean) => void;
}) {
  let [room, setRoom] = useState(""),
    [presets, showPresets] = useState(false),
    [edit, set] = useState<Preset>(),
    [busy, wait] = useState(false);
  let ds = s.devices.filter((d) => Object.keys(d.capabilities).length);
  function start(name?: string) {
    editing(!!name);
    set(
      name
        ? s.presets.find((p) => p.name === name) || { name, actions: [] }
        : undefined,
    );
  }
  async function perform(path: string, body: unknown = {}) {
    wait(true);
    try {
      let r = await api(path, body);
      if (path === "presets") {
        notify("Preset saved");
        start();
        return;
      }
      notify(
        (Array.isArray(r) ? r : [r])
          .map(
            (a) =>
              (s.devices.find((d) => d.id === a.id)?.name || a.id) +
              " · " +
              a.key +
              " " +
              (a.result === "Syncing" ? "sent" : a.result),
          )
          .join(" / "),
      );
    } catch {
      notify("Request failed");
    } finally {
      wait(false);
    }
  }
  function make(d: Device, key = Object.keys(d.capabilities)[0]): Action {
    return { id: d.id, key, value: d.state[key] ?? d.capabilities[key][0] };
  }
  if (!connected && !edit)
    return (
      <div className="homeIntro">
        <div className="welcome">
          <div className="eyebrow">
            <HousePlug /> Home controls
          </div>
          <h2>Connect your home</h2>
          <p>
            Choose a service to bring your lights, climate and air quality
            together.
          </p>
          <button onClick={() => settings()}>
            Manage plugins <ArrowRight />
          </button>
        </div>
        <div className="services">
          {(["HA", "HB", "SB"] as const).map((k) => {
            let Mark = marks[k];
            return (
              <button key={k} onClick={() => settings(k)}>
                <span className={"mark " + k}>
                  <Mark />
                </span>
                <div>
                  <strong>{plugins[k].name}</strong>
                  <small>{plugins[k].detail}</small>
                </div>
                <em>{s.health[k] === "Disabled" ? "Set up" : s.health[k]}</em>
                <ChevronRight />
              </button>
            );
          })}
        </div>
      </div>
    );

  if (edit)
    return (
      <div className="stack">
        <h2>Edit {edit.name}</h2>
        {edit.actions.map((a, i) => {
          let d = ds.find((x) => x.id === a.id);
          function update(v?: Action) {
            let actions = [...edit!.actions];
            if (v) actions[i] = v;
            else actions.splice(i, 1);
            set({ ...edit!, actions });
          }
          return (
            <div className="row" key={i}>
              <Choice
                title="Accessory"
                value={a.id}
                options={ds.map((x) => x.id)}
                label={(id) =>
                  ds.find((x) => x.id === id)?.name || "Unavailable"
                }
                change={(id) => update(make(ds.find((x) => x.id === id)!))}
              />
              {d && (
                <>
                  <Choice
                    title="Action"
                    value={a.key}
                    options={Object.keys(d.capabilities)}
                    change={(k) => update(make(d, k))}
                  />
                  {d.capabilities[a.key] && (
                    <PresetControl
                      range={d.capabilities[a.key]}
                      value={a.value}
                      send={(value) => update({ ...a, value })}
                    />
                  )}
                </>
              )}
              <button onClick={() => update()}>Remove</button>
            </div>
          );
        })}
        <div className="row">
          <button
            disabled={!ds.length}
            onClick={() =>
              set({ ...edit, actions: [...edit.actions, make(ds[0])] })
            }
          >
            Add action
          </button>
          <button
            disabled={busy || !edit.actions.length}
            onClick={() => perform("presets", edit)}
          >
            Save preset
          </button>
          <button onClick={() => start()}>Cancel</button>
        </div>
      </div>
    );
  const lights = s.devices.filter((d) => d.kind === "light");
  const choices = ["", ...new Set(lights.map((x) => x.room))];
  const active = choices.includes(room) ? room : "";
  const shown = lights.filter((l) => !active || l.room === active);
  const controllable = shown.filter(
    (light) => light.capabilities.Power?.length,
  );
  return (
    <div className="lighting">
      <div className="lightTools">
        {choices.length > 1 && (
          <Choice
            title="Room"
            value={active}
            options={choices}
            label={(x) => x || "All rooms"}
            change={setRoom}
          />
        )}
        <button onClick={rooms}>
          <DoorClosed />
          Manage rooms
        </button>
        {!presets && controllable.length > 0 && (
          <LightGroupPower
            lights={controllable}
            room={active}
            notify={notify}
          />
        )}
        {!!ds.length && (
          <button
            className={presets || !controllable.length ? "ml-auto" : undefined}
            aria-pressed={presets}
            onClick={() => showPresets(!presets)}
          >
            Presets
          </button>
        )}
      </div>
      {presets ? (
        <div className="row">
          {["Gaming", "Development", "Flight Sim", "Bedtime"].map((name) => {
            let exists = s.presets.some((p) => p.name === name);
            return (
              <div key={name}>
                <button
                  disabled={busy}
                  onClick={() =>
                    exists
                      ? perform("presets/" + encodeURIComponent(name) + "/run")
                      : start(name)
                  }
                >
                  {exists ? "" : "＋ "}
                  {name}
                </button>
                {exists && <button onClick={() => start(name)}>Edit</button>}
              </div>
            );
          })}
        </div>
      ) : shown.length ? (
        <div className="lampGrid">
          {shown.map((d) => (
            <Light
              colours={colours}
              saveColours={saveColours}
              key={d.id}
              d={d}
              notify={notify}
            />
          ))}
        </div>
      ) : (
        <div className="empty">
          <Lightbulb />
          <h2>No visible lights</h2>
          <button onClick={rooms}>Manage rooms</button>
        </div>
      )}
    </div>
  );
}
