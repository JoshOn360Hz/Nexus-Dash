import { TabSettings } from "./TabSettings";
import { PanelsTopLeft } from "lucide-react";
import { accentInk } from "../ambient/theme";
import { useSectionRail } from "./useSectionRail";
import { DoorbellSettings } from "./DoorbellSettings";
import { UpdateBadge, UpdateSettings } from "./UpdateSettings";
import {
  ArrowLeft,
  ChevronRight,
  Download,
  BellRing,
  Archive,
  CloudSun,
  DoorOpen,
  Moon,
  Palette,
  Plug,
  Timer,
  Monitor,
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
import { DisplaySettings } from "./DisplaySettings";
import { TimingSettings } from "./TimingSettings";
import { WeatherSettings } from "./WeatherSettings";

const sections = {
  Faces: Palette,
  Navigation: PanelsTopLeft,
  "Night mode": Moon,
  Weather: CloudSun,
  Display: Monitor,
  Timing: Timer,
  Rooms: DoorOpen,
  Plugins: Plug,
  Doorbell: BellRing,
  Backups: Archive,
  Updates: Download,
};
function DrawerGrip({ close }: { close: () => void }) {
  return (
    <button
      className="drawerGrip"
      aria-label="Back to dashboard"
      onClick={close}
    >
      <span />
    </button>
  );
}

function SettingsMenu({
  c,
  s,
  online,
  open,
  hidden,
}: {
  online: boolean;
  open: (page: string) => void;
  c: Config;
  s: Snapshot;
  hidden: boolean;
}) {
  const labels: Record<keyof typeof sections, string> = {
    Faces:
      c.faces.find((face) => face.id === c.active)?.name || "Clock & widgets",
    Navigation: "Tab order & tour",
    "Night mode": c.night.enabled ? c.night.start + " – " + c.night.end : "Off",
    Weather:
      (c.location.split(",")[0] || "Weather") +
      " · °" +
      (c.fahrenheit ? "F" : "C"),
    Display: "Cursor · " + c.cursor,
    Timing: c.rotate ? "Rotate every " + c.rotate + "s" : "Screen schedules",
    Rooms: s.devices.length + " device" + (s.devices.length === 1 ? "" : "s"),
    Plugins: "Connections",
    Doorbell: s.bellReady ? "Listening" : "Video & chime",
    Backups: "Import & export",
    Updates: "System software",
  };
  const { rail, indicator } = useSectionRail(hidden);
  return (
    <>
      {" "}
      <div ref={rail} hidden={hidden} className="sectionCards">
        {Object.entries(sections).map(([name, Icon]) => (
          <button aria-label={name} key={name} onClick={() => open(name)}>
            <span>
              <Icon />
            </span>
            <strong>{name}</strong>
            <small>{labels[name as keyof typeof sections]}</small>
            <ChevronRight className="cardArrow" />
            {name === "Updates" && <UpdateBadge online={online} />}
          </button>
        ))}
      </div>
      {!hidden && (
        <div className="sectionTrack" aria-hidden="true" ref={indicator}>
          <span />
        </div>
      )}
    </>
  );
}
export function Editor({
  replay,
  close,

  initial,
  pending,
  tab,
  save,
  s,
  w,
  online,
  notify,
}: {
  close: () => void;

  replay: () => void;
  initial: Config;
  pending: boolean;
  tab: string;
  save: (c: Config) => void;
  s: Snapshot;
  w: WeatherState;
  online: boolean;
  notify: (s: string) => void;
}) {
  const [plugin, selectPlugin] = useState<Plugin | undefined>(
    keys.includes(tab as Plugin) ? (tab as Plugin) : undefined,
  );
  let [c, edit] = useState(initial),
    [invalid, setInvalid] = useState(false),
    [page, open] = useState(
      tab === "Settings" ? "" : keys.includes(tab as Plugin) ? "Plugins" : tab,
    ),
    [style, mode] = useState("Style");
  let i = c.faces.findIndex((x) => x.id === c.active),
    f = c.faces[i];
  function set(c: Config) {
    edit(c);
    setInvalid(true);
    const parsed = config.safeParse(c);
    if (c.night.enabled && c.night.start === c.night.end)
      return notify("Choose different start and end times");
    if (!parsed.success)
      return notify(
        "Check " +
          parsed.error.issues[0].path.join(" / ") +
          " · " +
          parsed.error.issues[0].message,
      );
    setInvalid(false);
    save(parsed.data);
  }
  return (
    <div
      className="preferences"
      style={
        {
          "--on-accent": accentInk(f.accent),
          "--a": f.accent,
          "--plot": f.accent,
        } as CSSProperties
      }
    >
      <SettingsMenu c={c} s={s} online={online} open={open} hidden={!!page} />
      {page && (
        <div className="drawerActions">
          <button
            aria-label={plugin ? "All plugins" : "Back to settings"}
            onClick={() => (plugin ? selectPlugin(undefined) : open(""))}
          >
            <ArrowLeft />
            Back
          </button>
        </div>
      )}
      {page && (
        <div className="settingsBody" data-section={page} key={page}>
          {page === "Faces" && (
            <FaceSettings {...{ c, set, s, w, online, notify, style, mode }} />
          )}
          {page === "Navigation" && <TabSettings {...{ c, set, replay }} />}
          {page === "Night mode" && <NightSettings {...{ c, set }} />}
          {page === "Weather" && <WeatherSettings {...{ c, set, notify }} />}
          {page === "Display" && <DisplaySettings {...{ c, set }} />}
          {page === "Timing" && <TimingSettings {...{ c, set }} />}
          {page === "Rooms" && <Rooms s={s} c={c} set={set} />}
          {page === "Plugins" && (
            <Plugins
              key={plugin ?? "all"}
              id={plugin}
              choose={selectPlugin}
              health={s.health}
            />
          )}
          {page === "Updates" && <UpdateSettings dirty={pending || invalid} />}
          {page === "Doorbell" && <DoorbellSettings {...{ s, c, set }} />}
          {page === "Backups" && (
            <BackupSettings {...{ c, set, notify, open, replay }} />
          )}
        </div>
      )}
      <DrawerGrip close={close} />
    </div>
  );
}
