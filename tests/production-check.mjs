import { spawn } from "node:child_process";
import { once } from "node:events";
const port = 4319,
  origin = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["server.ts"], {
  env: {
    ...process.env,
    PORT: String(port),
    HOST: "127.0.0.1",
    DB: ":memory:",
    ORIGIN: origin,
  },
  stdio: "inherit",
});
try {
  await new Promise((r) => setTimeout(r, 1300));
  const smoke = spawn(process.execPath, ["tests/browser.mjs", origin], {
    stdio: "inherit",
  });
  const [code] = await once(smoke, "exit");
  process.exitCode = code;
  if (process.argv.includes("--weather")) {
    const places = await fetch(origin + "/api/places?q=London").then((r) =>
      r.json(),
    );
    if (!places.length) throw Error("Geocoder unavailable");
    let path = origin + "/api/displays/weathercheck/config";
    let cfg = await fetch(path).then((r) => r.json());
    await fetch(path, {
      method: "PUT",
      headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ ...cfg, ...places[0] }),
    });
    const forecast = await fetch(
      origin + "/api/weather?display=weathercheck",
    ).then((r) => r.json());
    console.log("Daily forecasts:", forecast.data.daily.time.length);
  }
} finally {
  child.kill();
}
