import { Lightbulb, LightbulbOff, LoaderCircle } from "lucide-react";
import { useState } from "react";
import type { Device } from "../../shared/contracts";
import { api } from "../lib/api";

type Props = {
  lights: Device[];
  room: string;
  notify: (message: string) => void;
};

export function LightGroupPower({ lights, room, notify }: Props) {
  const [sending, setSending] = useState<boolean | null>(null);
  const online = lights.filter((light) => light.available);
  const offline = lights.length - online.length;

  async function change(value: boolean, targets: Device[]) {
    setSending(value);
    try {
      const results = await Promise.allSettled(
        targets.map(async (light) => {
          const response = await api(
            "devices/" + encodeURIComponent(light.id) + "/actions",
            { key: "Power", value },
          );
          return (
            response.result === "Syncing" || response.result === "Confirmed"
          );
        }),
      );
      const failed = results.filter(
        (r) => r.status === "rejected" || !r.value,
      ).length;
      const messages = [];
      if (failed)
        messages.push(
          failed + (failed === 1 ? " light failed" : " lights failed"),
        );
      if (offline) messages.push(offline + " offline");
      if (messages.length) notify(messages.join(" · "));
    } finally {
      setSending(null);
    }
  }

  return (
    <div
      className="lightGroupPower"
      role="group"
      aria-label={"Lights · " + (room || "All rooms")}
      aria-busy={sending !== null}
    >
      {[true, false].map((value) => {
        const targets = online.filter((light) => light.state.Power !== value);
        const Icon = value ? Lightbulb : LightbulbOff;
        const selected = online.length > 0 && !targets.length && !offline;
        return (
          <button
            key={String(value)}
            aria-pressed={selected}
            disabled={sending !== null || !targets.length}
            onClick={() => change(value, targets)}
          >
            {sending === value ? (
              <LoaderCircle className="syncSpinner" aria-hidden="true" />
            ) : (
              <Icon aria-hidden="true" />
            )}
            {value ? "All on" : "All off"}
          </button>
        );
      })}
    </div>
  );
}
