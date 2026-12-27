import { useState } from "react";
import { Download, Play, RotateCcw, Upload } from "lucide-react";
import { config, defaults } from "../../shared/contracts";
import type { Notify, SettingsProps } from "./settingsTypes";

export function BackupSettings({
  c,
  set,
  notify,
  open,
  replay,
}: SettingsProps & {
  replay: () => void;
  notify: Notify;
  open: (section: string) => void;
}) {
  const [replacement, confirm] = useState<typeof c>();
  if (replacement)
    return (
      <div className="stack">
        <h2>Replace display settings?</h2>
        <p>
          This replaces your faces, photos, location and schedules immediately.
        </p>
        <div className="backupActions">
          <button onClick={() => confirm(undefined)}>Cancel</button>
          <button
            className="primary"
            onClick={() => {
              set(replacement);
              open("Faces");
            }}
          >
            Replace settings
          </button>
        </div>
      </div>
    );
  return (
    <div className="stack">
      <h2>Backup & restore</h2>
      <p>Export your faces, photos, weather location and schedules.</p>
      <div className="backupActions">
        <button
          onClick={() => {
            let a = document.createElement("a");
            a.download = "nexus-display.json";
            a.href = URL.createObjectURL(new Blob([JSON.stringify(c)]));
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          }}
        >
          <Download />
          Export JSON
        </button>
        <label
          className="file"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              e.currentTarget.querySelector("input")?.click();
            }
          }}
        >
          <Upload />
          Import JSON
          <input
            hidden
            type="file"
            accept=".json"
            onChange={async (e) => {
              try {
                confirm(
                  config.parse(JSON.parse(await e.target.files![0].text())),
                );
              } catch {
                notify("Invalid backup");
              }
            }}
          />
        </label>
        <button onClick={replay}>
          <Play />
          Replay onboarding
        </button>
        <button
          onClick={() => {
            confirm(defaults());
          }}
        >
          <RotateCcw />
          Reset defaults
        </button>
      </div>
    </div>
  );
}
