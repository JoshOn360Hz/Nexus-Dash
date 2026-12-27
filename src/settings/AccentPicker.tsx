import { useState } from "react";
import { Check } from "lucide-react";
import { ColourPicker } from "../lights/ColourPicker";
const presets = {
  Rose: "#efaaa9",
  Coral: "#ff937e",
  Apricot: "#ffc599",
  Honey: "#ffdb77",
  Lime: "#c4e989",
  Mint: "#90d8c5",
  Aqua: "#75dfe9",
  Blue: "#9acaff",
  Periwinkle: "#abb3ff",
  Lilac: "#d3b8ff",
  Pink: "#ffade1",
  Ivory: "#fffaf3",
};
export function AccentPicker({
  value,
  change,
  colours,
  saveColours,
}: {
  value: string;
  change: (hex: string) => void;
  colours: string[];
  saveColours: (list: string[]) => Promise<void>;
}) {
  const [editing, edit] = useState(false);
  const active = Object.entries(presets).find(
    ([, hex]) => hex === value.toLowerCase(),
  )?.[0];
  return (
    <div className="setting accentRow">
      <div className="accentLabel">
        Accent<small>{active ?? value.toUpperCase()}</small>
      </div>
      <div className="swatches" role="group" aria-label="Accent colours">
        {Object.entries(presets).map(([name, hex]) => (
          <button
            key={name}
            aria-pressed={active === name}
            aria-label={name}
            style={{ background: hex }}
            onClick={() => change(hex)}
          >
            {active === name && <Check />}
          </button>
        ))}
      </div>
      <button
        className="customAccent"
        aria-label="Custom accent"
        aria-pressed={!active}
        onClick={() => edit(true)}
      >
        Custom
      </button>
      {editing && (
        <ColourPicker
          accent={value}
          colours={colours}
          saveColours={saveColours}
          applyAccent={change}
          close={() => edit(false)}
        />
      )}
    </div>
  );
}
