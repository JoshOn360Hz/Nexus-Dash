import { useRef, useState } from "react";
import type { Action, Device, Snapshot, Value } from "../../shared/contracts";
import { api } from "../lib/api";

export function useClimateCommands(
  snapshot: Snapshot,
  notify: (message: string) => void,
) {
  const [local, setLocal] = useState<Action[]>([]);
  const queues = useRef(new Map<string, Action[]>());

  async function drain(id: string, name: string, queue: Action[]) {
    while (queue.length) {
      const action = queue[0];
      const { key, value } = action;
      try {
        const { result } = await api(
          "devices/" + encodeURIComponent(id) + "/actions",
          { key, value },
        );
        if (result !== "Syncing" && result !== "Confirmed")
          notify(name + " · " + key + " " + result);
      } catch {
        notify("Could not reach " + name);
      } finally {
        // The server broadcasts pending state before returning. Release only
        // this tap so a slow response cannot undo a newer selection.
        queue.shift();
        setLocal((items) => items.filter((item) => item !== action));
      }
    }
    queues.current.delete(id);
  }

  function sendClimate(device: Device, key: string, value: Value) {
    const { id, name } = device;
    const action = { id, key, value };
    const queue = queues.current.get(id) ?? [];
    queues.current.set(id, queue);
    // Collapse repeated adjustments while the previous write is in flight.
    if (queue.length > 1 && queue.at(-1)?.key === key) queue.pop();
    queue.push(action);
    setLocal((items) => [
      ...items.filter((item) => item.id !== id || item.key !== key),
      action,
    ]);
    if (queue.length === 1) void drain(id, name, queue);
  }

  const s = local.length
    ? { ...snapshot, pending: [...(snapshot.pending ?? []), ...local] }
    : snapshot;
  return { s, sendClimate };
}
