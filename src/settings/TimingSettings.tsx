import { Plus, Trash2, Clock3, Repeat2, CalendarClock } from "lucide-react";
import { Choice } from "../components/Choice";
import { TimePicker } from "../components/TimePicker";
import type { SettingsProps } from "./settingsTypes";

export function TimingSettings({ c, set }: SettingsProps) {
  return (
    <div className="scheduleCards">
      {(["idle", "rotate"] as const).map((k) => (
        <section key={k}>
          <h2>
            {k === "idle" ? <Clock3 /> : <Repeat2 />}
            {k === "idle" ? "Return to clock" : "Rotate screens"}
          </h2>
          <p>
            {k === "idle"
              ? "Return to Home after a period of inactivity."
              : "Cycle through Home, Lights and Climate."}
          </p>
          <Choice
            title="Interval"
            options={[
              "0",
              "15",
              "30",
              "60",
              "120",
              "300",
              "600",
              "1800",
              "3600",
            ]}
            value={String(c[k])}
            label={(x) =>
              +x ? (+x % 60 ? x + " seconds" : +x / 60 + " min") : "Off"
            }
            change={(v) => set({ ...c, [k]: +v })}
          />
        </section>
      ))}
      <section>
        <h2>
          <CalendarClock />
          Face schedules
        </h2>
        <p>Switch clock faces at specific times.</p>
        <button
          onClick={() =>
            set({
              ...c,
              schedule: [...c.schedule, { time: "22:00", id: c.active }],
            })
          }
        >
          <Plus />
          Add schedule
        </button>
      </section>
      {c.schedule.map((x, j) => (
        <div className="row" key={j}>
          <TimePicker
            value={x.time}
            change={(time) =>
              set({
                ...c,
                schedule: c.schedule.map((y) => (y === x ? { ...x, time } : y)),
              })
            }
          />
          <Choice
            title="Scheduled face"
            value={x.id}
            options={c.faces.map((y) => y.id)}
            label={(v) => c.faces.find((y) => y.id === v)!.name}
            change={(id) =>
              set({
                ...c,
                schedule: c.schedule.map((y) => (y === x ? { ...x, id } : y)),
              })
            }
          />
          <button
            aria-label="Remove schedule"
            onClick={() =>
              set({ ...c, schedule: c.schedule.filter((y) => y !== x) })
            }
          >
            <Trash2 />
          </button>
        </div>
      ))}
    </div>
  );
}
