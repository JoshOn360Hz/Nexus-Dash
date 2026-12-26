import { Check, Lightbulb, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Action, Device } from "../../shared/contracts";
import { hexColour, parseHex, tint } from "./colour";

export function ColourPicker({
  d,
  colours,
  saveColours,
  send,
  close,
}: {
  d: Device;
  colours: string[];
  saveColours: (c: string[]) => Promise<void>;
  send: (actions: Omit<Action, "id">[]) => Promise<void>;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const level = Number(d.state.Brightness ?? 0),
    h = Number(d.state.Hue ?? 0),
    sat = Number(d.state.Saturation ?? 100);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const [hue, setHue] = useState(h),
    [saturation, setSat] = useState(sat);
  const [hex, setHex] = useState<string | null>(null),
    [saving, savingNow] = useState(false),
    [saveError, report] = useState(false);
  const code = hex ?? hexColour(hue, saturation, level || 100);
  const parsed = parseHex(code);
  const normalized = "#" + code.replace(/^#/, "").toUpperCase();
  const saved = colours.includes(normalized);
  function enter(value: string) {
    setHex(value.toUpperCase());
    const v = parseHex(value);
    if (v) {
      setHue(v.h);
      setSat(v.s);
    }
  }
  async function toggleSaved() {
    if (!parsed || saving) return;
    savingNow(true);
    report(false);
    try {
      await saveColours(
        saved
          ? colours.filter((x) => x !== normalized)
          : [...colours, normalized],
      );
    } catch {
      report(true);
    } finally {
      savingNow(false);
    }
  }
  const palette = [
    ["Red", 0],
    ["Amber", 32],
    ["Yellow", 55],
    ["Lime", 90],
    ["Green", 135],
    ["Mint", 162],
    ["Cyan", 188],
    ["Blue", 220],
    ["Indigo", 250],
    ["Violet", 275],
    ["Pink", 312],
    ["Coral", 343],
  ] as const;
  const colourName =
    saturation < 5
      ? "White"
      : palette.reduce((a, b) =>
          Math.abs(((b[1] - hue + 540) % 360) - 180) <
          Math.abs(((a[1] - hue + 540) % 360) - 180)
            ? b
            : a,
        )[0];
  const rgb = parsed ? normalized : tint(hue, saturation);
  function reset() {
    report(false);
    setHue(h);
    setSat(sat);
    setHex(null);
  }

  function pick(e: React.PointerEvent<HTMLDivElement>) {
    setHex(null);
    const box = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2;
    if (d.capabilities.Hue)
      setHue(Math.round(((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360));
    if (d.capabilities.Saturation)
      setSat(Math.min(100, Math.round((Math.hypot(x, y) * 222) / box.width)));
  }
  return (
    <dialog
      ref={dialog}
      onClose={close}
      className="picker colourPanel"
      aria-label={"Pick colour for " + d.name}
      style={{ "--picked": rgb } as CSSProperties}
    >
      <div>
        <div className="row">
          <div className="pickerHeading">
            <Lightbulb />
            <h2>{d.name}</h2>
          </div>
          <button
            aria-label="Cancel colour"
            className="ml-auto"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="colourBody">
          <div
            className="wheel"
            aria-valuetext={colourName + " " + saturation + "%"}
            role="slider"
            tabIndex={0}
            aria-label="Colour"
            aria-valuemin={0}
            aria-valuemax={360}
            aria-valuenow={hue}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              pick(e);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) pick(e);
            }}
            onKeyDown={(e) => {
              if (e.key.startsWith("Arrow")) {
                setHex(null);
                e.preventDefault();
              }
              if (
                d.capabilities.Hue &&
                ["ArrowLeft", "ArrowRight"].includes(e.key)
              )
                setHue((hue + (e.key === "ArrowLeft" ? -5 : 5) + 360) % 360);
              if (
                d.capabilities.Saturation &&
                ["ArrowUp", "ArrowDown"].includes(e.key)
              )
                setSat(
                  Math.min(
                    100,
                    Math.max(0, saturation + (e.key === "ArrowUp" ? 5 : -5)),
                  ),
                );
            }}
          >
            <i
              style={{
                background: rgb,

                left:
                  50 +
                  Math.sin((hue * Math.PI) / 180) * saturation * 0.45 +
                  "%",
                top:
                  50 -
                  Math.cos((hue * Math.PI) / 180) * saturation * 0.45 +
                  "%",
              }}
            />
          </div>

          <div className="colourMenu">
            <div className="sampleRow">
              <span className="sample" />
              <div>
                <strong>{parsed?.v === 0 ? "Black" : colourName}</strong>
                <small>
                  {hex && parsed
                    ? parsed.v + "% brightness"
                    : saturation + "% saturation"}
                </small>
              </div>
              <button onClick={reset}>Reset</button>
            </div>
            <div className="toneSet">
              <small>Colours</small>
              <div className="paletteGrid">
                {palette.map(([name, v]) => (
                  <button
                    key={name}
                    aria-label={name}
                    aria-pressed={hue === v && saturation === 100}
                    style={{ "--tone": tint(v, 95) } as CSSProperties}
                    onClick={() => {
                      setHex(null);
                      setHue(v);
                      setSat(100);
                    }}
                  >
                    {hue === v && saturation === 100 && <Check />}
                  </button>
                ))}
              </div>
            </div>
            <div className="toneSet">
              <div className="customLine">
                <label>
                  <span>Custom colour</span>
                  <input
                    autoComplete="off"
                    aria-label="Hex colour"
                    aria-invalid={!parsed}
                    spellCheck={false}
                    maxLength={7}
                    value={code}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => enter(e.target.value)}
                  />
                </label>
                <button
                  disabled={
                    !parsed || saving || (!saved && colours.length >= 12)
                  }
                  onClick={toggleSaved}
                >
                  {saved ? <Trash2 /> : <Plus />}
                  {saved ? "Remove" : "Save"}
                </button>
              </div>
              {!parsed && <small>Enter a six-digit hex colour.</small>}
              {saveError && <small>Could not save colour. Try again.</small>}
            </div>
            <button
              disabled={!parsed}
              className="primary applyTone"
              onClick={() => {
                dialog.current?.close();
                const changes: Omit<Action, "id">[] = [];
                if (
                  hex &&
                  parsed &&
                  d.capabilities.Brightness &&
                  parsed.v !== level
                )
                  changes.push({
                    key: "Brightness",
                    value: Math.max(
                      Number(d.capabilities.Brightness[0]),
                      parsed.v,
                    ),
                  });
                if (d.capabilities.Hue && hue !== h)
                  changes.push({ key: "Hue", value: hue });
                if (d.capabilities.Saturation && saturation !== sat)
                  changes.push({ key: "Saturation", value: saturation });
                if (changes.length) void send(changes);
              }}
            >
              <Check />
              Apply colour
            </button>
          </div>
          {colours.length > 0 && (
            <section className="savedShelf">
              <div className="savedHeading">
                Saved colours <small>{colours.length} / 12</small>
              </div>
              <div className="paletteGrid savedColours">
                {colours.map((x) => (
                  <button
                    key={x}
                    aria-label={"Use " + x}
                    aria-pressed={x === normalized}
                    style={{ "--tone": x } as CSSProperties}
                    onClick={() => enter(x)}
                  >
                    {x === normalized && <Check />}
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </dialog>
  );
}
