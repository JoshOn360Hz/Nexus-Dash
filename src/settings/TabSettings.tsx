import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  GripHorizontal,
  RotateCcw,
  Play,
} from "lucide-react";
import { defaultTabs } from "../../shared/contracts";
import { tabs } from "../components/Navigation";
import type { SettingsProps } from "./settingsTypes";
export function TabSettings({
  c,
  set,
  replay,
}: SettingsProps & { replay: () => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number }>();
  function move(from: number, to: number) {
    if (from === to) return;
    const order = [...c.tabOrder];
    order.splice(to, 0, ...order.splice(from, 1));
    set({ ...c, tabOrder: order });
  }
  return (
    <div className="tabSettings">
      <div className="tabTools">
        <h2>Tab order</h2>
        <button onClick={() => set({ ...c, tabOrder: [...defaultTabs] })}>
          <RotateCcw />
          Reset order
        </button>
        <button onClick={replay}>
          <Play />
          Replay tour
        </button>
      </div>
      <div className="orderRow" ref={row}>
        {c.tabOrder.map((name, i) => {
          const Icon = tabs[name];
          return (
            <div
              key={name}
              className="orderTile"
              data-over={drag?.to === i}
              data-drag={drag?.from === i}
            >
              <div
                className="tabHandle"
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ from: i, to: i });
                }}
                onPointerMove={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                  const tiles = Array.from(row.current!.children);
                  const to = tiles.findIndex((t) => {
                    const b = t.getBoundingClientRect();
                    return (
                      e.clientX >= b.left &&
                      e.clientX <= b.right &&
                      e.clientY >= b.top &&
                      e.clientY <= b.bottom
                    );
                  });
                  if (to >= 0 && to !== drag?.to) setDrag({ from: i, to });
                }}
                onPointerUp={() => {
                  if (drag) move(drag.from, drag.to);
                  setDrag(undefined);
                }}
                onLostPointerCapture={() => setDrag(undefined)}
              >
                <GripHorizontal />
                <Icon />
                <strong>{name}</strong>
              </div>
              <div>
                <button
                  aria-label={"Move " + name + " left"}
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  <ArrowLeft />
                </button>
                <button
                  aria-label={"Move " + name + " right"}
                  disabled={i === c.tabOrder.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ArrowRight />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
