import {
  ArrowRight,
  ChevronRight,
  DoorClosed,
  HousePlug,
  Lightbulb,
} from "lucide-react";
import { type CSSProperties, useState } from "react";
import type { Snapshot } from "../../shared/contracts";
import { plugins, type Plugin } from "../../shared/plugins";
import { Choice } from "../components/Choice";
import { marks } from "../settings/pluginIcons";
import { Light } from "./Light";
import { LightGroupPower } from "./LightGroupPower";

export function Lights({
  colours,
  saveColours,
  rooms,
  connected,
  s,
  notify,
  settings,
}: {
  colours: string[];
  saveColours: (c: string[]) => Promise<void>;
  rooms: () => void;
  connected: boolean;
  settings: (id?: Plugin) => void;
  s: Snapshot;
  notify: (msg: string) => void;
}) {
  const [room, setRoom] = useState("");
  if (!connected)
    return (
      <div className="homeIntro">
        <div className="welcome">
          <div className="eyebrow">
            <HousePlug /> Lighting controls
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
        {controllable.length > 0 && (
          <LightGroupPower
            lights={controllable}
            room={active}
            notify={notify}
          />
        )}
      </div>
      {shown.length ? (
        <div
          className="lampGrid"
          data-compact={shown.length > 6}
          style={{ "--columns": Math.ceil(shown.length / 2) } as CSSProperties}
        >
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
