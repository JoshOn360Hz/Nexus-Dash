import { Download, RotateCcw, Upload } from "lucide-react";
import { config, defaults } from "../../shared/contracts";
import type { Notify, SettingsProps } from "./settingsTypes";

export function BackupSettings({
  c,
  set,
  notify,
  open,
}: SettingsProps & { notify: Notify; open: (section: string) => void }) {
  return (
    <div className="stack">
      <h2>Display backups</h2>
      <p>
        Export your faces, photos, weather location and schedules. Imports and
        resets take effect when you save.
      </p>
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
                set(config.parse(JSON.parse(await e.target.files![0].text())));
                open("Faces");
              } catch {
                notify("Invalid backup");
              }
            }}
          />
        </label>
        <button
          onClick={() => {
            set(defaults());
            open("Faces");
          }}
        >
          <RotateCcw />
          Reset defaults
        </button>
      </div>
    </div>
  );
}
