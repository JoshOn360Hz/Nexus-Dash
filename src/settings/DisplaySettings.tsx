import { Check, MousePointer2, MousePointerBan, Timer } from "lucide-react";
import { cursorModes } from "../../shared/contracts";
import type { SettingsProps } from "./settingsTypes";

const options = {
  Auto: [Timer, "Hide after 3 seconds or on touch. Move the mouse to show it."],
  "Always hidden": [
    MousePointerBan,
    "Keep the cursor hidden, even when the mouse moves.",
  ],
  "Always visible": [
    MousePointer2,
    "Keep the cursor visible when the mouse is idle.",
  ],
} as const;

export function DisplaySettings({ c, set }: SettingsProps) {
  return (
    <div className="cursorModes" role="group" aria-label="Mouse cursor">
      {cursorModes.map((mode) => {
        const [Icon, description] = options[mode];
        return (
          <button
            key={mode}
            aria-label={mode}
            aria-pressed={mode === c.cursor}
            onClick={() => set({ ...c, cursor: mode })}
          >
            <Icon />
            <strong>{mode}</strong>
            <span>{description}</span>
            {mode === c.cursor && <Check />}
          </button>
        );
      })}
    </div>
  );
}
