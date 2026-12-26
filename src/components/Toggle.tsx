import { Power } from "lucide-react";

export function Toggle({
  label,
  on,
  change,
}: {
  label: string;
  on: boolean;
  change: (v: boolean) => void;
}) {
  return (
    <button
      className="stateButton"
      aria-pressed={on}
      onClick={() => change(!on)}
    >
      {label === "On" || label === "Off" ? <Power /> : <span>{label}</span>}
      <strong>{on ? "On" : "Off"}</strong>
    </button>
  );
}
