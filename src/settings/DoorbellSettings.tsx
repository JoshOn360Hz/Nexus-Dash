import type { Snapshot } from "../../shared/contracts";
import { Toggle } from "../components/Toggle";
import { Choice } from "../components/Choice";
import { chime } from "../security/DoorbellPopup";
import type { SettingsProps } from "./settingsTypes";
import { BellRing } from "lucide-react";
export function DoorbellSettings({
  s,
  c,
  set,
}: { s: Snapshot } & SettingsProps) {
  const prefs = c.doorbell;
  const change = (patch: Partial<typeof prefs>) =>
    set({ ...c, doorbell: { ...prefs, ...patch } });
  return (
    <div className="stack">
      <h2>Doorbell</h2>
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
      <Toggle
        label="Play chime"
        on={prefs.chime}
        change={(chime) => change({ chime })}
      />
      <div className="setting">
        Dismiss after
        <Choice
          title="Dismiss after"
          options={["15", "30", "45", "60", "90", "120"]}
          value={String(prefs.duration)}
          label={(x) => x + " seconds"}
          change={(x) => change({ duration: Number(x) })}
        />
      </div>
      <button onClick={chime}>
        <BellRing />
        Test chime
      </button>
    </div>
  );
}
