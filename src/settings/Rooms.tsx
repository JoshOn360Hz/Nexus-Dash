import { DoorOpen, Eye, EyeOff } from "lucide-react";
import type { Config, Snapshot } from "../../shared/contracts";

export function Rooms({
  s,
  c,
  set,
}: {
  s: Snapshot;
  c: Config;
  set: (c: Config) => void;
}) {
  const rooms = [
    ...new Set([
      ...s.devices.map((d) => c.rooms[d.id]?.trim() || d.room),
      ...c.hiddenRooms,
    ]),
  ];
  function flip(key: "hiddenRooms" | "hiddenDevices", item: string) {
    set({
      ...c,
      [key]: c[key].includes(item)
        ? c[key].filter((x) => x !== item)
        : [...c[key], item],
    });
  }
  return (
    <div className="stack roomManager">
      <h2>Rooms & devices</h2>
      <p>
        Give devices the same room name to group them. Hidden rooms and devices
        stay connected but disappear from this display.
      </p>
      <div className="roomChips">
        {rooms.map((r) => {
          const hidden = c.hiddenRooms.includes(r);
          return (
            <button
              key={r}
              aria-pressed={!hidden}
              onClick={() => flip("hiddenRooms", r)}
            >
              {hidden ? <EyeOff /> : <Eye />}
              {r} · {hidden ? "Hidden" : "Shown"}
            </button>
          );
        })}
      </div>
      {!s.devices.length && <p>No devices connected.</p>}
      {s.devices.map((d) => {
        let hidden = c.hiddenDevices.includes(d.id);
        return (
          <div className="assignment" key={d.id}>
            <strong>{d.name}</strong>
            <label>
              <DoorOpen />
              <input
                aria-label={"Room for " + d.name}
                placeholder={d.room}
                value={c.rooms[d.id] || ""}
                maxLength={50}
                onChange={(e) =>
                  set({ ...c, rooms: { ...c.rooms, [d.id]: e.target.value } })
                }
              />
            </label>
            <button
              aria-label={(hidden ? "Show " : "Hide ") + d.name}
              onClick={() => flip("hiddenDevices", d.id)}
            >
              {hidden ? <EyeOff /> : <Eye />}
              {hidden ? "Hidden" : "Shown"}
            </button>
          </div>
        );
      })}
    </div>
  );
}
