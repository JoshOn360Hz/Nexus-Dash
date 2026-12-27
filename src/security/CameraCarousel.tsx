import {
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Camera } from "../../shared/contracts";
import { ChevronRight } from "lucide-react";

const wide = matchMedia("(min-aspect-ratio: 5/2) and (min-width: 960px)");
function subscribe(change: () => void) {
  wide.addEventListener("change", change);
  return () => wide.removeEventListener("change", change);
}
export function useCameraCarousel() {
  return useSyncExternalStore(subscribe, () => wide.matches);
}

export function CameraCarousel({
  rows,
  selected,
  pick,
  live,
  preview,
  controls,
}: {
  rows: Camera[];
  selected: number;
  pick: (id: string) => void;
  live: ReactNode;
  preview: (index: number) => ReactNode;
  controls: ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const current = rows[selected].id;
  useLayoutEffect(() => {
    const el = rail.current!;
    const card = el.querySelector<HTMLElement>(".activeCamera")!;
    el.scrollTo({
      left: card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2,
      behavior:
        (el.scrollLeft || el.dataset.ready) &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth"
          : "instant",
    });
    el.dataset.ready = "true";
  }, [current, selected, rows.length]);
  useLayoutEffect(() => {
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
    <div className="cameraRail" ref={rail} aria-label="Cameras" role="region">
      {rows.map((row, k) =>
        k === selected ? (
          <section className="cameraCard activeCamera" key={row.id}>
            <div className="watchMain">{live}</div>
            <div className="watchTitle">
              <h2>{row.name}</h2>
              {controls}
            </div>
          </section>
        ) : (
          <button
            className="cameraCard"
            key={row.id}
            aria-label={"View " + row.name}
            onClick={() => pick(row.id)}
          >
            {preview(k)}
            <span>
              <b>{row.name}</b>
              <ChevronRight />
            </span>
          </button>
        ),
      )}
    </div>
  );
}
