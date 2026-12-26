import { writeFileSync } from "node:fs";
let seed = 17,
  r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2400 1000" preserveAspectRatio="none"><defs><radialGradient id="sky" cx="55%" cy="48%" r="70%"><stop stop-color="#ffcf94"/><stop offset=".24" stop-color="#d47b72"/><stop offset=".52" stop-color="#654763"/><stop offset=".83" stop-color="#25304a"/><stop offset="1" stop-color="#121b2d"/></radialGradient></defs><path fill="url(#sky)" d="M0 0H2400V1000H0Z"/>';
for (let i = 0; i < 450; i++)
  svg +=
    '<circle fill="#fff4ee" opacity="' +
    r().toFixed(2) +
    '" cx="' +
    Math.floor(r() * 2400) +
    '" cy="' +
    Math.floor(r() * 430) +
    '" r="' +
    (r() * 1.7).toFixed(1) +
    '"/>';

for (let [j, color] of [
  "#a66370",
  "#795068",
  "#503d5b",
  "#303049",
  "#1d2438",
  "#101929",
  "#0b101e",
].entries()) {
  let h = (x) =>
    560 +
    j * 62 -
    Math.abs(x - 1280) * 0.2 +
    Math.sin(x / (110 + j * 7) + j * 8) * 43 +
    Math.cos(x / 57 - j * 3) * 17 +
    Math.sin(x / 17) * 5;
  let points = [];
  function split(x, y, end, v) {
    if (end - x < 4) {
      points.push([x, Math.round(y)]);
      return;
    }
    let mid = (x + end) / 2,
      z = (y + v) / 2 + (r() - 0.5) * Math.pow(end - x, 0.8);
    split(x, y, mid, z);
    split(mid, z, end, v);
  }
  for (let x = 0; x < 2400; x += 100) split(x, h(x), x + 100, h(x + 100));
  svg +=
    '<path fill="' +
    color +
    '" d="M0 1000L' +
    points.map(([x, y]) => Math.round(x) + " " + y).join(" ") +
    'H2400V1000Z"/>';
  if (j >= 4) {
    let d = "";
    for (let [x, y] of points) {
      if (r() < 0.48) continue;
      let a = Math.round(x),
        b = Math.round(y + 12),
        s = Math.round((j - 3) ** 2 * (2 + r() ** 3 * 14)) + 10;
      d += "M" + a + " " + (b - s);
      for (let k = 1; k <= 5; k++)
        d +=
          "L" +
          (a + Math.round(s * k * 0.028)) +
          " " +
          Math.round(b - s + (s * k) / 5) +
          "h-" +
          Math.round(s * k * 0.015);
      for (let k = 5; k >= 1; k--)
        d +=
          "L" +
          (a - Math.round(s * k * 0.028)) +
          " " +
          Math.round(b - s + (s * k) / 5) +
          "h" +
          Math.round(s * k * 0.015);
      d += "Z";
    }
    svg += '<path fill="' + color + '" d="' + d + '"/>';
  }
}
writeFileSync("public/alpine.svg", svg + "</svg>");
