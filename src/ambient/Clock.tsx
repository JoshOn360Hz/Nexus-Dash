import type { Face } from "../../shared/contracts";
import { useTime } from "../lib/useTime";

const pad = (n: number) => String(n).padStart(2, "0");
export function Clock({ f }: { f: Face }) {
  let t = useTime(f.seconds && f.template !== "Night"),
    h = t.getHours(),
    m = t.getMinutes(),
    s = t.getSeconds();
  return (
    <div className="clock">
      {f.template === "Analog" ? (
        <svg viewBox="-101 -101 202 202" className="dial">
          {Array.from({ length: 60 }, (_, i) => (
            <line
              key={i}
              transform={"rotate(" + 6 * i + ")"}
              y1="-97"
              y2={i % 5 ? -93 : -84}
              stroke="currentColor"
              strokeWidth={i % 5 ? 1 : 3}
            />
          ))}
          {[h * 30 + m / 2, m * 6, ...(f.seconds ? [s * 6] : [])].map(
            (a, i) => (
              <line
                key={i}
                strokeLinecap="round"
                strokeWidth={[8, 5, 2][i]}
                stroke={i === 2 ? "var(--a)" : "currentColor"}
                transform={"rotate(" + a + ")"}
                y1="6"
                y2={[-49, -76, -88][i]}
              />
            ),
          )}
          <circle r="5" fill="var(--a)" />
        </svg>
      ) : (
        <div className="digits">
          {f.h12 ? h % 12 || 12 : pad(h)}
          <span>:</span>
          {pad(m)}
          <small>
            {f.seconds && f.template !== "Night" ? ":" + pad(s) : ""}
            {f.h12 ? (h < 12 ? " AM" : " PM") : ""}
          </small>
        </div>
      )}
      {f.date && (
        <div className="date">
          {t.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </div>
      )}
    </div>
  );
}
