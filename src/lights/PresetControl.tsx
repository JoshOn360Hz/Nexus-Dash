import { useEffect, useState } from "react";
import type { Value } from "../../shared/contracts";
import { Choice } from "../components/Choice";
import { Toggle } from "../components/Toggle";

export function PresetControl({
  range,
  value,
  send,
}: {
  range: Value[];
  value: Value;
  send: (v: Value) => void;
}) {
  let [local, set] = useState(value);
  useEffect(() => set(value), [value]);
  if (typeof range[0] === "boolean")
    return <Toggle label={value ? "On" : "Off"} on={!!value} change={send} />;
  if (typeof range[0] === "number")
    return (
      <>
        <input
          type="range"
          min={Number(range[0])}
          max={Number(range[1])}
          value={Number(local ?? range[0])}
          onChange={(e) => set(+e.target.value)}
          onPointerUp={(e) => send(+e.currentTarget.value)}
          onKeyUp={(e) => send(+e.currentTarget.value)}
        />
        {local}
      </>
    );
  return (
    <Choice
      title="Set value"
      value={String(value ?? "")}
      options={range.map(String)}
      label={(v) => (v === "false" ? "Off" : v === "true" ? "On" : v)}
      change={(x) => send(range.find((v) => String(v) === x)!)}
    />
  );
}
