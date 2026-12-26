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
  X,
} from "lucide-react";
import { useState, type CSSProperties } from "react";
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
  fullscreen,
  initial,
  tab,
  save,
  s,
  w,
  online,
  notify,
}: {
  close: () => void;
  fullscreen: React.ReactNode;
  initial: Config;
  tab: string;
  save: (c: Config) => Promise<void>;
  s: Snapshot;
  w: WeatherState;
  online: boolean;
  notify: (s: string) => void;
}) {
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
      <div className="toolbar">
        <h2>Settings</h2>
        {fullscreen}
        {page !== "Plugins" && (
          <button className="primary" disabled={busy} onClick={submit}>
            <Check />
            Save
          </button>
        )}
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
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
