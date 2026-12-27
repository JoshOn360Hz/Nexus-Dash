import { useSyncExternalStore, type ReactNode } from "react";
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
  return (
    <div className="cameraRail" aria-label="Cameras" role="region">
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
