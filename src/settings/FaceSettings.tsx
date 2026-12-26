import { widgetDetails } from "../ambient/Widget";
import { Pencil, LayoutGrid } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { CSSProperties } from "react";
import {
  newFace,
  templates,
  uid,
  widgets,
  type Face,
  type Snapshot,
} from "../../shared/contracts";
import type { WeatherState } from "../../shared/weather";
import { FaceView } from "../ambient/FaceView";
import { backdrop, theme, widgetCount } from "../ambient/theme";
import { Choice } from "../components/Choice";
import { Toggle } from "../components/Toggle";
import { visible } from "../lib/visible";
import type { Notify, SettingsProps } from "./settingsTypes";

export function FaceSettings({
  c,
  set,
  s,
  w,
  online,
  notify,
  style,
  mode,
}: SettingsProps & {
  s: Snapshot;
  w: WeatherState;
  online: boolean;
  notify: Notify;
  style: string;
  mode: (value: string) => void;
}) {
  let i = c.faces.findIndex((x) => x.id === c.active),
    f = c.faces[i];
  function update(p: Partial<Face>) {
    set({ ...c, faces: c.faces.map((x) => (x === f ? { ...f, ...p } : x)) });
  }
  function add(x: Face) {
    set({ ...c, active: x.id, faces: [...c.faces, x] });
  }
  function move(j: number) {
    let faces = [...c.faces];
    faces.splice(j, 0, ...faces.splice(i, 1));
    set({ ...c, faces });
  }
  function remove() {
    let faces = c.faces.filter((x) => x !== f);
    set({
      ...c,
      faces,
      active: faces[0].id,
      schedule: c.schedule.filter((x) => x.id !== f.id),
    });
  }
  const count = widgetCount(f.template);
  const snapshot = visible(s, c);
  return (
    <div className="editor">
      <div className="stack">
        <div
          className={"preview " + theme(f, new Date().getHours())}
          style={
            {
              "--a": f.accent,
              backgroundImage: backdrop(f),
            } as CSSProperties
          }
          inert
        >
          <FaceView {...{ s: snapshot, w, online, f }} go={() => {}} />
        </div>
        <div className="faceList">
          {c.faces.map((x) => (
            <button
              key={x.id}
              aria-pressed={x === f}
              onClick={() => set({ ...c, active: x.id })}
            >
              {x === f && <Check />}
              {x.name}
            </button>
          ))}
        </div>
        <small>Save to use this face as your default.</small>
      </div>
      <div className="stack" data-panel={style}>
        <div className="segments">
          {["Style", "Widgets", "Manage"].map((x) => (
            <button key={x} aria-pressed={style === x} onClick={() => mode(x)}>
              {x}
            </button>
          ))}
        </div>
        {style === "Style" ? (
          <>
            {f.template !== "Night" && (
              <>
                <div className="setting">
                  Accent
                  <div className="swatches">
                    {[
                      "#ffc599",
                      "#efaaa9",
                      "#d3b8ff",
                      "#9acaff",
                      "#90d8c5",
                      "#fffaf3",
                    ].map((x, j) => (
                      <button
                        aria-label={
                          ["Apricot", "Rose", "Lilac", "Blue", "Mint", "Ivory"][
                            j
                          ]
                        }
                        key={x}
                        aria-pressed={f.accent === x}
                        style={{ background: x }}
                        onClick={() => update({ accent: x })}
                      >
                        {f.accent === x && <Check />}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="setting">
                  Theme
                  <Choice
                    title="Theme"
                    options={["Dark", "Light", "Adaptive", "OLED"] as const}
                    value={f.theme}
                    change={(theme) => update({ theme })}
                  />
                </div>
                <div className="setting">
                  Background
                  <Choice
                    title="Background"
                    options={["Solid", "Alpine", "Photo"] as const}
                    value={f.background}
                    change={(background) => update({ background })}
                  />
                </div>
                {(f.background === "Photo" || f.template === "Photo") && (
                  <label
                    className="file"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.currentTarget.querySelector("input")?.click();
                      }
                    }}
                  >
                    <Upload />
                    Choose photo · up to 2 MB
                    <input
                      hidden
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        let file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 2000000)
                          return notify("Choose an image under 2 MB");
                        let r = new FileReader();
                        r.onload = () =>
                          update({
                            background: "Photo",
                            photo: String(r.result),
                          });
                        r.readAsDataURL(file);
                      }}
                    />
                  </label>
                )}
              </>
            )}
            {!count && (
              <div className="setting">
                Position
                <Choice
                  title="Clock position"
                  options={["Left", "Center", "Right"] as const}
                  value={f.position}
                  change={(position) => update({ position })}
                />
              </div>
            )}
            <div className="switches">
              <Toggle
                label="Date"
                on={f.date}
                change={(date) => update({ date })}
              />
              {f.template !== "Analog" && (
                <Toggle
                  label="12 hour"
                  on={f.h12}
                  change={(h12) => update({ h12 })}
                />
              )}
              {f.template !== "Night" && (
                <Toggle
                  label="Seconds"
                  on={f.seconds}
                  change={(seconds) => update({ seconds })}
                />
              )}
            </div>
          </>
        ) : style === "Widgets" ? (
          <div className="slotCards" key={f.id}>
            {!count && (
              <div className="noSlots">
                <LayoutGrid />
                <strong>{f.template} has no widgets</strong>
                <p>Choose Studio, Modular or Analog to add widgets.</p>
              </div>
            )}
            {f.slots.slice(0, count).map((name, index) => {
              const info = widgetDetails({ name, s: snapshot, w, online });
              const Icon = info?.Icon ?? Plus;
              return (
                <Choice
                  key={index}
                  title={"Slot " + (index + 1)}
                  value={name}
                  options={widgets}
                  change={(value) => {
                    const slots = [...f.slots];
                    slots[index] = value;
                    update({ slots });
                  }}
                >
                  <span className="slotCaption">
                    Slot {index + 1}
                    <Pencil />
                  </span>
                  <Icon className="slotIcon" />
                  <strong>{info ? name : "Add widget"}</strong>
                  <small>
                    {info
                      ? info.value === name
                        ? info.caption
                        : info.value
                      : "Empty"}
                  </small>
                </Choice>
              );
            })}
          </div>
        ) : (
          <>
            <div className="setting">
              Name
              <input
                aria-label="Face name"
                maxLength={40}
                value={f.name}
                onChange={(e) => update({ name: e.target.value })}
              />
            </div>
            <div className="setting">
              Template
              <Choice
                title="Template"
                options={templates}
                value={f.template}
                change={(template) => update({ template })}
              />
            </div>
            <div className="row">
              <button
                aria-label="Move earlier"
                disabled={!i}
                onClick={() => move(i - 1)}
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Move later"
                disabled={i === c.faces.length - 1}
                onClick={() => move(i + 1)}
              >
                <ArrowRight />
              </button>
              <button
                disabled={c.faces.length >= 20}
                onClick={() =>
                  add({
                    ...f,
                    id: uid(),
                    name: f.name.slice(0, 35) + " copy",
                  })
                }
              >
                <Copy />
                Duplicate
              </button>
              <button disabled={c.faces.length === 1} onClick={remove}>
                <Trash2 />
                Delete
              </button>
              <button
                disabled={c.faces.length >= 20}
                onClick={() => add(newFace())}
              >
                <Plus />
                New face
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
