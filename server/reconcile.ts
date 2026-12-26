import type { Action, Device, Snapshot } from "../shared/contracts.ts";

// Keep requests separate from telemetry. A read can settle only the command
// that was current when that read began, never a later tap.
type Pending = {
  action: Action;
  provider: string;
  ready: boolean;
  climate: boolean;
  matchedAt?: number;
  attempt: number;
  next: number;
};
const delays = ({ provider, climate }: Pending) =>
  climate
    ? [2000, 4000, 8000, 12000, 16000, 20000, 20000, 20000, 20000]
    : provider === "SB"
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
            // Only beginRead can confirm a command from a fresh sample.
            if (p.next <= Date.now() + 150) {
              const ms = delays(p)[++p.attempt];
              if (
                !ms &&
                p.matchedAt !== undefined &&
                p.attempt === delays(p).length
              )
                p.next = Date.now() + 6500;
              else if (ms) p.next = Date.now() + ms;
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
        pending = pending.filter((p) => {
          if (!batch.includes(p)) return true;
          if (
            !matches(
              rows.find((d) => d.id === p.action.id),
              p.action,
            )
          ) {
            p.matchedAt = undefined;
            return true;
          }
          // Homebridge can echo a write before Daikin's next status update.
          if (!p.climate) return false;
          p.matchedAt ??= Date.now();
          return Date.now() - p.matchedAt < 6000;
        });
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
        climate: provider === "HB" && d.kind === "climate",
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
        entry.next = Date.now() + delays(entry)[0];
        schedule(provider);
      }
      return "Syncing";
    },
  };
}
