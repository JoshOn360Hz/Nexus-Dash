import { DoorbellSettings } from "./DoorbellSettings";
import { UpdateBadge, UpdateSettings } from "./UpdateSettings";
import {
  ArrowLeft,
  ChevronRight,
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
import { useEffect, useRef, useState, type CSSProperties } from "react";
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
function DrawerGrip({ close }: { close: () => void }) {
  const start = useRef<number | null>(null);
  return (
    <button
      className="drawerGrip"
      aria-label="Back to dashboard"
      onPointerDown={(e) => {
        if (e.isPrimary && e.button === 0) {
          start.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      }}
      onPointerUp={(e) => {
        if (!e.isPrimary || start.current === null) return;
        const distance = start.current - e.clientY;
        start.current = null;
        if (distance > 34 || Math.abs(distance) < 8) close();
      }}
      onPointerCancel={() => (start.current = null)}
      onClick={(e) => {
        if (!e.detail) close();
      }}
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
    "Night mode": c.night.enabled ? c.night.start + " – " + c.night.end : "Off",
    Weather:
      (c.location.split(",")[0] || "Weather") +
      " · °" +
      (c.fahrenheit ? "F" : "C"),
    Timing: c.rotate ? "Rotate every " + c.rotate + "s" : "Screen schedules",
    Rooms: s.devices.length + " device" + (s.devices.length === 1 ? "" : "s"),
    Plugins: "Connections",
    Doorbell: s.bellReady ? "Listening" : "Video & chime",
    Backups: "Import & export",
    Updates: "System software",
  };
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rail.current!;
    function wheel(e: WheelEvent) {
      if (
        e.ctrlKey ||
        e.deltaX ||
        !e.deltaY ||
        el.scrollWidth <= el.clientWidth
      )
        return;
      e.preventDefault();
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  return (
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
  );
}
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
  let [c, set] = useState(initial),
    [page, open] = useState(
      tab === "Settings" ? "" : keys.includes(tab as Plugin) ? "Plugins" : tab,
    ),
    [busy, wait] = useState(false),
    [style, mode] = useState("Style");
  let i = c.faces.findIndex((x) => x.id === c.active),
    f = c.faces[i];
  const dirty = JSON.stringify(c) !== JSON.stringify(initial);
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
      <SettingsMenu c={c} s={s} online={online} open={open} hidden={!!page} />
      {(page || dirty) && (
        <div className="drawerActions">
          {page && (
            <button aria-label="Back to settings" onClick={() => open("")}>
              <ArrowLeft />
              Back
            </button>
          )}
          {(dirty || (!!page && !["Plugins", "Updates"].includes(page))) && (
            <button className="primary" disabled={busy} onClick={submit}>
              <Check />
              Save
            </button>
          )}
        </div>
      )}
      {page && (
        <div className="settingsBody" data-section={page} key={page}>
          {page === "Faces" && (
            <FaceSettings {...{ c, set, s, w, online, notify, style, mode }} />
          )}
          {page === "Night mode" && <NightSettings {...{ c, set }} />}
          {page === "Weather" && <WeatherSettings {...{ c, set, notify }} />}
          {page === "Timing" && <TimingSettings {...{ c, set }} />}
          {page === "Rooms" && <Rooms s={s} c={c} set={set} />}
          {page === "Plugins" && (
            <Plugins
              initial={
                keys.includes(tab as Plugin) ? (tab as Plugin) : undefined
              }
              health={s.health}
            />
          )}
          {page === "Updates" && <UpdateSettings dirty={dirty} />}
          {page === "Doorbell" && <DoorbellSettings {...{ s, c, set }} />}
          {page === "Backups" && (
            <BackupSettings {...{ c, set, notify, open }} />
          )}
        </div>
      )}
      <DrawerGrip close={close} />
    </div>
  );
}
