import type { Snapshot } from "../../shared/contracts";
import { Toggle } from "../components/Toggle";
import { Choice } from "../components/Choice";
import { chime } from "../security/DoorbellPopup";
import type { SettingsProps } from "./settingsTypes";
import { BellRing, Video, Volume2, Timer } from "lucide-react";
export function DoorbellSettings({
  s,
  c,
  set,
}: { s: Snapshot } & SettingsProps) {
  const prefs = c.doorbell;
  const change = (patch: Partial<typeof prefs>) =>
    set({ ...c, doorbell: { ...prefs, ...patch } });
  return (
    <div className="scheduleCards">
      <section>
        <h2>
          <Video />
          Doorbell
        </h2>
        {s.doorbells?.length ? (
          s.doorbells.map((b) => (
            <div className="setting" key={b.id}>
              <strong>{b.name}</strong>
              <small>
                {s.bellReady
                  ? "Listening via Homebridge"
                  : "Waiting for Homebridge"}
              </small>
            </div>
          ))
        ) : (
          <p>
            {s.health.HB === "Connected"
              ? "No video doorbell detected. Check that the Ring plugin exposes the camera in Homebridge Accessories."
              : "Connect Homebridge in Plugins to discover video doorbells."}
          </p>
        )}
        <Toggle
          label="Show video on ring"
          on={prefs.popup}
          change={(popup) => change({ popup })}
        />
      </section>
      <section>
        <h2>
          <Volume2 />
          Sound
        </h2>
        <button onClick={chime}>
          <BellRing />
          Test chime
        </button>
        <Toggle
          label="Play chime"
          on={prefs.chime}
          change={(chime) => change({ chime })}
        />
      </section>
      <section>
        <h2>
          <Timer />
          Dismiss after
        </h2>
        <p>Choose how long the video stays on screen.</p>
        <Choice
          title="Dismiss after"
          options={["15", "30", "45", "60", "90", "120"]}
          value={String(prefs.duration)}
          label={(x) => x + " seconds"}
          change={(x) => change({ duration: Number(x) })}
        />
      </section>
    </div>
  );
}
