import type { Face } from "../../shared/contracts";

export function theme(f: Face, h: number) {
  return f.template === "Night"
    ? "Night"
    : f.theme === "Adaptive"
      ? h >= 7 && h < 19
        ? "Light"
        : "Dark"
      : f.theme;
}
export function backdrop(f: Face) {
  return f.template === "Night"
    ? "none"
    : f.background === "Alpine"
      ? "radial-gradient(circle at 52% 41%, #ffdda8 0%, #ffdda8 2.55%, transparent 2.65%), url(/alpine.svg)"
      : f.background !== "Photo" && f.background !== "Solid"
        ? "url(/" + f.background.toLowerCase() + ".svg)"
        : f.background === "Photo" && f.photo
          ? "url(" + f.photo + ")"
          : "none";
}
const slotCounts: Record<Face["template"], number> = {
  Studio: 3,
  Modular: 4,
  Analog: 2,
  Minimal: 0,
  Photo: 0,
  Night: 0,
};
export function widgetCount(template: Face["template"]) {
  return slotCounts[template];
}
