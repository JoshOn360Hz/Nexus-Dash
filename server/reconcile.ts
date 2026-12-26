import type { Action, Device, Snapshot } from "../shared/contracts.ts";

// Keep requests separate from telemetry. A read can settle only the command
// that was current when that read began, never a later tap.
type Pending = {
  action: Action;
  provider: string;
  ready: boolean;
  attempt: number;
  next: number;
};
const delays = (provider: string) =>
  provider === "SB"
    ? [2400, 5000, 9000, 15000]
    : [900, 1900, 3800, 6500, 10000, 12000];
function overlaps(a: Action, b: Action, provider: string) {
  return (
    a.id === b.id &&
    (a.key === b.key ||
      (provider === "SB" &&
        ["Mode", "Speed"].includes(a.key) &&
        ["Mode", "Speed"].includes(b.key)))
  );
}
export function matches(d: Device | undefined, a: Action) {
  if (!d?.available) return false;
  if (d.provider === "SB" && a.key === "Speed" && d.state.Mode !== "Normal")
    return false;
  return String(d.state[a.key]) === String(a.value);
}
export function reconciliation(
  state: Snapshot,
  broadcast: () => void,
  refresh: Map<string, () => Promise<void>>,
) {
  let pending: Pending[] = [];
  const timers = new Map<string, NodeJS.Timeout>();
  const running = new Set<string>();
  function publish() {
    state.pending = pending.map((p) => p.action);
    broadcast();
  }
  function schedule(provider: string) {
    clearTimeout(timers.get(provider));
    if (running.has(provider)) return;
    const now = Date.now();
    const due = Math.min(
      ...pending
        .filter((p) => p.provider === provider && p.ready)
        .map((p) => p.next),
    );
    if (!Number.isFinite(due)) return;
    timers.set(
      provider,
      setTimeout(
        async () => {
          running.add(provider);
          const batch = pending.filter(
            (p) => p.provider === provider && p.ready,
          );
          try {
            await refresh.get(provider)?.();
          } catch {
            /* A later read may recover. */
          }
          for (const p of batch) {
            if (!pending.includes(p)) continue;
            const d = state.devices.find((x) => x.id === p.action.id);
            if (matches(d, p.action)) pending = pending.filter((x) => x !== p);
            else if (p.next <= Date.now() + 150) {
              const ms = delays(provider)[++p.attempt];
              if (ms) p.next = Date.now() + ms;
              else {
                pending = pending.filter((x) => x !== p);
                state.missed = [
                  ...(state.missed || []).filter((a) => a.id !== p.action.id),
                  p.action,
                ];
              }
            }
          }
          running.delete(provider);
          publish();
          schedule(provider);
        },
        Math.max(0, due - now),
      ),
    );
  }
  return {
    beginRead(provider: string) {
      const batch = pending.filter((p) => p.provider === provider && p.ready);
      return (rows: Device[]) => {
        pending = pending.filter(
          (p) =>
            !batch.includes(p) ||
            !matches(
              rows.find((d) => d.id === p.action.id),
              p.action,
            ),
        );
        state.pending = pending.map((p) => p.action);
        schedule(provider);
      };
    },
    clear(provider: string) {
      pending = pending.filter((x) => x.provider !== provider);
      state.pending = pending.map((x) => x.action);
      state.missed = state.missed?.filter(
        (a) =>
          !state.devices.some((d) => d.id === a.id && d.provider === provider),
      );
      schedule(provider);
    },
    async send(d: Device, action: Action, write: () => Promise<unknown>) {
      const provider = d.provider;
      const entry: Pending = {
        provider,
        action,
        ready: false,
        attempt: 0,
        next: 0,
      };
      pending = pending.filter((p) => !overlaps(p.action, action, provider));
      state.missed = state.missed?.filter((a) => a.id !== action.id);
      pending.push(entry);
      publish();
      try {
        await write();
      } catch (e) {
        // A transport timeout can occur after the appliance has accepted the request.
        if (!(
          e instanceof Error && ["AbortError", "TimeoutError"].includes(e.name)
        )) {
          pending = pending.filter((p) => p !== entry);
          publish();
          return "Failed";
        }
      }
      if (pending.includes(entry)) {
        entry.ready = true;
        entry.next = Date.now() + delays(provider)[0];
        schedule(provider);
      }
      return "Syncing";
    },
  };
}
