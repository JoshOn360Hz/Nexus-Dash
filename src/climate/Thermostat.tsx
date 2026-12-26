import { Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Device, Value } from "../../shared/contracts";

function point(deg: number, r = 99) {
  const a = (deg * Math.PI) / 180;
  return [120 + Math.sin(a) * r, 120 - Math.cos(a) * r];
}
function arc(end: number) {
  const [x, y] = point(-138);
  return (
    "M" +
    x +
    " " +
    y +
    " A99 99 0 " +
    (end > 42 ? 1 : 0) +
    " 1 " +
    point(end).join(" ")
  );
}
export function Thermostat({
  device,
  send,
  busy,
  field,
}: {
  device: Device;
  send: (k: string, v: Value) => void;
  busy: boolean;
  field: string;
}) {
  const fan = field === "Speed";
  const [min, max] = device.capabilities[field].map(Number);
  const value = Number(device.state[field] ?? min);
  const [target, preview] = useState(value);
  const dragging = useRef(false);
  useEffect(() => {
    if (!dragging.current && !busy) preview(value);
  }, [value, busy]);
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)));
  const angle = -138 + (276 * (clamp(target) - min)) / Math.max(1, max - min);
  const [cx, cy] = point(angle);
  function move(e: PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2,
      y = e.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) < box.width * 0.22) return;
    let deg = (Math.atan2(x, -y) * 180) / Math.PI;
    if (Math.abs(deg) > 150) return;
    const next = clamp(min + ((deg + 138) / 276) * (max - min));
    preview(next);
    return next;
  }
  function apply(n: number) {
    if (busy) return;
    preview(clamp(n));
    if (clamp(n) !== value) send(field, clamp(n));
  }
  return (
    <div className="dialControl">
      <button
        aria-label={fan ? "Decrease fan speed" : "Decrease temperature"}
        disabled={busy || target <= min}
        onClick={() => apply(target - 1)}
      >
        <Minus />
      </button>
      <div
        className="tempDial"
        tabIndex={0}
        role="slider"
        aria-label={fan ? "Fan speed" : "Target temperature"}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={target}
        aria-disabled={busy}
        onPointerDown={(e) => {
          if (busy || !e.isPrimary) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragging.current = true;
          move(e);
        }}
        onPointerMove={(e) => {
          if (dragging.current && e.isPrimary) move(e);
        }}
        onPointerUp={(e) => {
          if (dragging.current && e.isPrimary) {
            dragging.current = false;
            apply(move(e) ?? target);
          }
        }}
        onPointerCancel={() => {
          dragging.current = false;
          preview(value);
        }}
        onKeyDown={(e) => {
          if (
            [
              "ArrowUp",
              "ArrowRight",
              "ArrowDown",
              "ArrowLeft",
              "Home",
              "End",
            ].includes(e.key)
          ) {
            e.preventDefault();
            apply(
              e.key === "Home"
                ? min
                : e.key === "End"
                  ? max
                  : target +
                    (["ArrowUp", "ArrowRight"].includes(e.key) ? 1 : -1),
            );
          }
        }}
      >
        <svg viewBox="0 0 240 240" fill="none">
          <path
            d={arc(138)}
            stroke="var(--soft)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d={arc(angle)}
            stroke="currentColor"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {Array.from({ length: max - min + 1 }, (_, i) => {
            const a = -138 + (i * 276) / Math.max(max - min, 1);
            return (
              <line
                key={i}
                transform={"rotate(" + a + " 120 120)"}
                x1="120"
                x2="120"
                y1="37"
                y2="42"
                stroke="currentColor"
                opacity={a <= angle ? 0.8 : 0.23}
                strokeWidth="1.5"
              />
            );
          })}
          <circle
            cx={cx}
            cy={cy}
            r="11"
            fill="white"
            stroke="currentColor"
            strokeWidth="3"
          />
        </svg>
        <div>
          <small>
            {fan
              ? "Fan speed"
              : field.startsWith("Cooling")
                ? "Cool to"
                : field.startsWith("Heating")
                  ? "Heat to"
                  : "Set to"}
          </small>
          <strong>
            {target}
            {fan ? "" : "°"}
          </strong>
          <small>{fan ? min + " – " + max : min + "° – " + max + "°"}</small>
        </div>
      </div>
      <button
        aria-label={fan ? "Increase fan speed" : "Increase temperature"}
        disabled={busy || target >= max}
        onClick={() => apply(target + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}
