import { TimePicker } from "../components/TimePicker";
import { Toggle } from "../components/Toggle";
import type { SettingsProps } from "./settingsTypes";

export function NightSettings({ c, set }: SettingsProps) {
  return (
    <div className="stack">
      <h2>Automatic night mode</h2>
      <p>
        Use a dim, warm clock on black during these hours. The daytime face
        returns automatically. Times follow this display.
      </p>
      <Toggle
        label="Night mode"
        on={c.night.enabled}
        change={(enabled) => set({ ...c, night: { ...c.night, enabled } })}
      />
      {(["start", "end"] as const).map((k) => (
        <div className="setting" key={k}>
          {k === "start" ? "Starts at" : "Ends at"}
          <TimePicker
            value={c.night[k]}
            change={(v) => set({ ...c, night: { ...c.night, [k]: v } })}
          />
        </div>
      ))}
      <small>
        Night mode takes priority over face schedules. Monitor brightness stays
        unchanged.
      </small>
    </div>
  );
}
