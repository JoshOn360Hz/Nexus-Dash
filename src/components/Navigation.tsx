import {

  House,
  Lightbulb,
  Thermometer,

  Cctv,
} from "lucide-react";
import type { CSSProperties, PointerEvent } from "react";

const tabs = {
  Home: House,
  Lights: Lightbulb,
  Climate: Thermometer,
  Security: Cctv,
};
export const pages=["Weather",...Object.keys(tabs)];
export const rotatingPages = Object.keys(tabs).filter(
  (name) => name !== "Security",
);
type Props = { page: string; go: (name: string) => void };

// Chromium can suppress the next synthesized click after a fast swipe.
// Navigate on a touch release inside the button, retaining click for keyboard and mouse.
function touchRelease(
  e: PointerEvent<HTMLButtonElement>,
  go: Props["go"],
  name: string,
) {
  if (!e.isPrimary || e.pointerType !== "touch") return;
  const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect();
  if (
    e.clientX >= left &&
    e.clientX <= right &&
    e.clientY >= top &&
    e.clientY <= bottom
  )
    go(name);
}

export function Navigation({ page, go }: Props) {
  const active = page === "Weather" ? "Home" : page;
  const style = {
    "--tab": Object.keys(tabs).indexOf(page),
    "--tabs": Object.keys(tabs).length,
  } as CSSProperties;
  return (
    <footer inert={page === "Weather"} aria-hidden={page === "Weather"}>
      <nav aria-label="Apps" style={style}>
        {Object.entries(tabs).map(([name,Icon])=><button key={name} aria-label={name} aria-pressed={name===active} onPointerUp={e=>touchRelease(e,go,name)} onClick={()=>go(name)}><Icon/><span>{name}</span></button>)}
      </nav>
      <div className="dots" aria-hidden="true">
        {pages.map((name) => (
          <i key={name} className={page === name ? "active" : ""} />
        ))}
      </div>
    </footer>
  );
}
