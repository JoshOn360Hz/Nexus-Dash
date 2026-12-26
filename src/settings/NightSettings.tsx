import { MoonStar, Sunrise, Sunset } from "lucide-react";
import { TimePicker } from "../components/TimePicker";
import { Toggle } from "../components/Toggle";
import type { SettingsProps } from "./settingsTypes";

function minutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function NightSettings({ c, set }: SettingsProps) {
  const { enabled, start, end } = c.night;
  const duration = (minutes(end) - minutes(start) + 1440) % 1440;
  const hours = Math.floor(duration / 60);
  const remaining = duration % 60;
  const summary = [hours && hours + "h", remaining && remaining + "m"]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="nightSchedule">
      <section className="nightOverview">
        <h2>
          <MoonStar /> Automatic night mode
        </h2>
        <p>
          Switch to a warm, dim clock every night. Screen brightness stays
          unchanged.
        </p>
        <Toggle
          label="Night mode"
          on={enabled}
          change={(enabled) => set({ ...c, night: { ...c.night, enabled } })}
        />
      </section>
      {(["start", "end"] as const).map((key) => (
        <section
          key={key}
          aria-label={key === "start" ? "Start time" : "End time"}
        >
          <h2>
            {key === "start" ? (
              <>
                <Sunset />
                Starts at
              </>
            ) : (
              <>
                <Sunrise />
                Ends at
              </>
            )}
          </h2>
          <TimePicker
            value={c.night[key]}
            change={(value) =>
              set({ ...c, night: { ...c.night, [key]: value } })
            }
          />
        </section>
      ))}
      <div className="nightTimeline">
        <strong>
          {duration ? summary + " per night" : "Choose different times"}
        </strong>
        <div aria-hidden="true">
          <i
            style={{
              left: minutes(start) / 14.4 + "%",
              width: duration / 14.4 + "%",
            }}
          />
          {minutes(end) < minutes(start) && (
            <i style={{ left: 0, width: minutes(end) / 14.4 + "%" }} />
          )}
        </div>
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>24:00</span>
      </div>
    </div>
  );
}
