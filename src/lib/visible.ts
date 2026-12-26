import type { Config, Snapshot } from "../../shared/contracts";

export function visible(s: Snapshot, c: Config) {
  return {
    ...s,
    devices: s.devices
      .map((d) => {
        const changes = s.pending?.filter((a) => a.id === d.id) || [];
        const state = { ...d.state };
        for (const a of changes) {
          state[a.key] = a.value;
          if (d.provider === "SB" && a.key === "Speed") state.Mode = "Normal";
        }
        return {
          ...d,
          state,
          syncing: changes.length > 0,
          missed: s.missed?.some((a) => a.id === d.id),
          room: c.rooms[d.id]?.trim() || d.room,
        };
      })
      .filter(
        (d) =>
          !c.hiddenRooms.includes(d.room) && !c.hiddenDevices.includes(d.id),
      ),
  };
}
