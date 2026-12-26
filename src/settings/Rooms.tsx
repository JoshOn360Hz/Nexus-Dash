import { useRef, useState } from "react";
import {
  DoorOpen,
  Eye,
  EyeOff,
  Lightbulb,
  Fan,
  Snowflake,
  Power,
  LayoutGrid,
  ChevronRight,
  Check,
  Plus,
  X,
  Undo2,
} from "lucide-react";
import type { Snapshot } from "../../shared/contracts";
import { LocationKeyboard } from "./LocationKeyboard";
import type { SettingsProps } from "./settingsTypes";

function Visibility({
  name,
  hidden,
  change,
  disabled = false,
}: {
  name: string;
  hidden: boolean;
  change: () => void;
  disabled?: boolean;
}) {
  const label = disabled ? "Hidden by room" : hidden ? "Show" : "Hide";
  return (
    <button
      className="visibility"
      aria-label={label + " " + name}
      title={label + " " + name}
      disabled={disabled}
      aria-pressed={!hidden}
      onClick={change}
    >
      {hidden ? <EyeOff /> : <Eye />}
    </button>
  );
}

export function Rooms({ s, c, set }: { s: Snapshot } & SettingsProps) {
  const [filter, choose] = useState<string | null>(null);
  const [editing, edit] = useState<string>();
  const [creating, create] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const devices = s.devices.map((d) => ({
    ...d,
    assigned: c.rooms[d.id]?.trim() || d.room,
  }));
  const rooms = [
    ...new Set([...devices.map((d) => d.assigned), ...c.hiddenRooms]),
  ];
  const current = filter !== null && rooms.includes(filter) ? filter : null;
  const shown = devices.filter(
    (d) => current === null || d.assigned === current,
  );
  const device = devices.find((d) => d.id === editing);
  function flip(key: "hiddenRooms" | "hiddenDevices", item: string) {
    set({
      ...c,
      [key]: c[key].includes(item)
        ? c[key].filter((x) => x !== item)
        : [...c[key], item],
    });
  }
  function move(room: string) {
    if (!device) return;
    const assignments = { ...c.rooms };
    if (room === device.room) delete assignments[device.id];
    else assignments[device.id] = room;
    set({ ...c, rooms: assignments });
    dialog.current?.close();
    create(false);
    edit(undefined);
  }
  return (
    <div className="roomDesk">
      <div className="roomFilters">
        <button aria-pressed={current === null} onClick={() => choose(null)}>
          <LayoutGrid />
          <strong>All devices</strong>
          <small>{devices.length}</small>
        </button>
        {rooms.map((room) => (
          <div className="roomFilter" key={room}>
            <button
              aria-pressed={current === room}
              onClick={() => choose(room)}
            >
              <DoorOpen />
              <strong>{room || "Unassigned"}</strong>
              <small>{devices.filter((d) => d.assigned === room).length}</small>
            </button>
            <Visibility
              name={room + " room"}
              hidden={c.hiddenRooms.includes(room)}
              change={() => flip("hiddenRooms", room)}
            />
          </div>
        ))}
      </div>
      <div className="roomDevices">
        {!shown.length && (
          <p>
            {current === null
              ? "No devices connected."
              : "No devices in this room."}
          </p>
        )}
        {shown.map((d) => {
          const Icon =
            d.kind === "light"
              ? Lightbulb
              : d.kind === "fan"
                ? Fan
                : d.kind === "climate"
                  ? Snowflake
                  : Power;
          const muted = c.hiddenRooms.includes(d.assigned);
          const hidden = muted || c.hiddenDevices.includes(d.id);
          return (
            <div className="deviceTile" key={d.id} data-hidden={hidden}>
              <button
                className="moveDevice"
                aria-label={"Room for " + d.name}
                onClick={() => {
                  edit(d.id);
                  dialog.current?.showModal();
                }}
              >
                <Icon />
                <span>
                  <strong>{d.name}</strong>
                  <small>
                    {d.assigned || "Unassigned"}
                    {hidden ? (muted ? " · Room hidden" : " · Hidden") : ""}
                  </small>
                </span>
                <ChevronRight />
              </button>
              <Visibility
                name={d.name}
                hidden={hidden}
                disabled={muted}
                change={() => flip("hiddenDevices", d.id)}
              />
            </div>
          );
        })}
      </div>
      <dialog
        className="picker movePicker"
        ref={dialog}
        aria-label="Move device"
        onCancel={(e) => e.stopPropagation()}
      >
        <div>
          <div className="row">
            <h2>Move {device?.name}</h2>
            <button
              className="ml-auto"
              aria-label="Cancel move"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </div>
          <div className="choices">
            {rooms.map((room) => (
              <button
                key={room}
                aria-pressed={room === device?.assigned}
                onClick={() => move(room)}
              >
                <DoorOpen />
                {room || "Unassigned"}
                {room === device?.assigned && <Check />}
              </button>
            ))}
            {device && c.rooms[device.id] && (
              <button onClick={() => move(device.room)}>
                <Undo2 />
                Default room
              </button>
            )}
            <button
              onClick={() => {
                dialog.current?.close();
                create(true);
              }}
            >
              <Plus />
              New room
            </button>
          </div>
        </div>
      </dialog>
      {creating && (
        <LocationKeyboard
          field="Room name"
          initial=""
          commit={move}
          cancel={() => {
            create(false);
            dialog.current?.showModal();
          }}
        />
      )}
    </div>
  );
}
