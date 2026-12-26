export function hexColour(hue: number, saturation: number, brightness = 100) {
  const s = saturation / 100,
    v = brightness / 100;
  return (
    "#" +
    [5, 3, 1]
      .map((n) => {
        const k = (n + hue / 60) % 6;
        return Math.round(
          255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))),
        )
          .toString(16)
          .padStart(2, "0");
      })
      .join("")
      .toUpperCase()
  );
}
export function parseHex(text: string) {
  if (!/^#?[a-f0-9]{6}$/i.test(text)) return;
  const [r, g, b] = text
    .replace("#", "")
    .match(/../g)!
    .map((x) => parseInt(x, 16));
  const max = Math.max(r, g, b),
    delta = max - Math.min(r, g, b);
  const raw = !delta
    ? 0
    : r === max
      ? (g - b) / delta
      : g === max
        ? 2 + (b - r) / delta
        : 4 + (r - g) / delta;
  return {
    h: Math.round((raw * 60 + 360) % 360),
    s: max ? Math.round((delta / max) * 100) : 0,
    v: Math.round((max / 255) * 100),
  };
}
export function tint(h: number, s: number) {
  return "hsl(" + h + " " + s + "% " + (100 - s / 2) + "%)";
}
