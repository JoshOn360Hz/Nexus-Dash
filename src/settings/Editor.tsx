import { DoorbellSettings } from "./DoorbellSettings";
import { UpdateBadge, UpdateSettings } from "./UpdateSettings";
import {
  Download,
  BellRing,
  Archive,
  Check,
  CloudSun,
  DoorOpen,
  Moon,
  Palette,
  Plug,
  Timer,
} from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { type Config, config, type Snapshot } from "../../shared/contracts";
import { keys, type Plugin } from "../../shared/plugins";
import type { WeatherState } from "../../shared/weather";
import { BackupSettings } from "./BackupSettings";
import { FaceSettings } from "./FaceSettings";
import { NightSettings } from "./NightSettings";
import { Plugins } from "./Plugins";
import { Rooms } from "./Rooms";
import { TimingSettings } from "./TimingSettings";
import { WeatherSettings } from "./WeatherSettings";

const sections = {
  Faces: Palette,
  "Night mode": Moon,
  Weather: CloudSun,
  Timing: Timer,
  Rooms: DoorOpen,
  Plugins: Plug,
  Doorbell: BellRing,
  Backups: Archive,
  Updates: Download,
};
export function Editor({
  close,

  initial,
  tab,
  save,
  s,
  w,
  online,
  notify,
}: {
  close: () => void;

  initial: Config;
  tab: string;
  save: (c: Config) => Promise<void>;
  s: Snapshot;
  w: WeatherState;
  online: boolean;
  notify: (s: string) => void;
}) {
  const start = useRef<number | null>(null);
  let [c, set] = useState(initial),
    [page, open] = useState(
      tab === "Settings"
        ? "Faces"
        : keys.includes(tab as Plugin)
          ? "Plugins"
          : tab,
    ),
    [busy, wait] = useState(false),
    [style, mode] = useState("Style");
  let i = c.faces.findIndex((x) => x.id === c.active),
    f = c.faces[i];
  async function submit() {
    let parsed = config.safeParse(c);
    if (c.night.enabled && c.night.start === c.night.end)
      return notify("Choose different start and end times");
    if (!parsed.success)
      return notify(
        "Check " +
          parsed.error.issues[0].path.join(" / ") +
          " · " +
          parsed.error.issues[0].message,
      );
    wait(true);
    try {
      await save(parsed.data);
    } finally {
      wait(false);
    }
  }
  return (
    <div
      className="preferences"
      style={{ "--a": f.accent, "--plot": f.accent } as CSSProperties}
    >
      <div
        className="toolbar"
        onPointerDown={(e) => {
          if (!e.isPrimary || (e.target as Element).closest(".primary")) return;
          start.current = e.clientY;
          if (!(e.target as Element).closest("button"))
            e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          if (
            e.isPrimary &&
            start.current !== null &&
            start.current - e.clientY > 18
          )
            close();
          start.current = null;
        }}
        onPointerCancel={() => (start.current = null)}
      >
        <h2>Settings</h2>
        <button
          className="settingsGrip"
          aria-label="Back to dashboard"
          onClick={close}
        >
          <span />
        </button>
        {page !== "Plugins" && (
          <button className="primary" disabled={busy} onClick={submit}>
            <Check />
            Save
          </button>
        )}
      </div>
      <div className="rail">
        {Object.entries(sections).map(([x, Icon]) => {
          return (
            <button key={x} aria-pressed={page === x} onClick={() => open(x)}>
              <Icon />
              {x}
              {x === "Updates" && <UpdateBadge online={online} />}
            </button>
          );
        })}
      </div>
      <div className="settingsBody" key={page}>
        {page === "Faces" && (
          <FaceSettings {...{ c, set, s, w, online, notify, style, mode }} />
        )}
        {page === "Night mode" && <NightSettings {...{ c, set }} />}
        {page === "Weather" && <WeatherSettings {...{ c, set, notify }} />}
        {page === "Timing" && <TimingSettings {...{ c, set }} />}
        {page === "Rooms" && <Rooms s={s} c={c} set={set} />}
        {page === "Plugins" && (
          <Plugins
            initial={keys.includes(tab as Plugin) ? (tab as Plugin) : undefined}
            health={s.health}
          />
        )}
        {page === "Updates" && (
          <UpdateSettings
            dirty={JSON.stringify(c) !== JSON.stringify(initial)}
          />
        )}
        {page === "Doorbell" && <DoorbellSettings {...{ s, c, set }} />}
        {page === "Backups" && <BackupSettings {...{ c, set, notify, open }} />}
      </div>
    </div>
  );
}
