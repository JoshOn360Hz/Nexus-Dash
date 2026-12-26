import { usePages, PageDeck } from "./components/PageDeck";
import { DoorbellPopup, useDoorbell } from "./security/DoorbellPopup";
import { UpdateBadge } from "./settings/UpdateSettings";
import { useClimateCommands } from "./climate/useClimateCommands";
import { useQuery } from "@tanstack/react-query";
import { Maximize, Minimize, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { type Config, afterDark, config, defaults } from "../shared/contracts";
import type { WeatherState } from "../shared/weather";
import { FaceView } from "./ambient/FaceView";
import { backdrop, theme } from "./ambient/theme";
import { Climate } from "./climate/Climate";
import {
  Navigation,
  WeatherBack,
  PageButtons,
  pages,
  rotatingPages,
} from "./components/Navigation";
import { UnlockForm } from "./components/UnlockForm";
import { api } from "./lib/api";
import { useConnection } from "./lib/useConnection";
import { useGestures } from "./lib/useGestures";
import { useTime } from "./lib/useTime";
import { visible } from "./lib/visible";
import { Lights } from "./lights/Lights";
import { Security } from "./security/Security";
import { Editor } from "./settings/Editor";
import { Forecast } from "./weather/Forecast";

const id = new URLSearchParams(location.search).get("display") || "edge",
  path = "displays/" + encodeURIComponent(id) + "/config";
const setupProtect =
  new URLSearchParams(location.search).get("setup") === "protect";
function cached() {
  try {
    return config.parse(JSON.parse(localStorage.getItem(path) || ""));
  } catch {
    return defaults();
  }
}
export function App() {
  const { page, nearby, dragging, show, preview } = usePages(
    setupProtect ? "Security" : "Home",
  );
  let [c, set] = useState(cached),
    [modal, open] = useState(setupProtect ? "Protect" : ""),
    [msg, notify] = useState(""),
    [scheduled, switchTo] = useState(""),
    t = useTime(),
    dialog = useRef<HTMLDialogElement>(null),
    last = useRef(Date.now());
  const {
    locked,
    online,
    s: snapshot,
    reconnect,
    full,
    unlock,
  } = useConnection(path, apply);
  let current =
    c.faces.find((x) => x.id === (scheduled || c.active)) || c.faces[0];
  let f = afterDark(c.night, t.toTimeString().slice(0, 5))
      ? { ...current, template: "Night" as const, position: "Center" as const }
      : current,
    night = f.template === "Night" && page === "Home";
  const { s, sendClimate } = useClimateCommands(snapshot, notify);
  const bell = useDoorbell(s, c.doorbell, online && !locked);
  let weather = useQuery({
    queryKey: ["weather", c.location, c.lat, c.lon, c.fahrenheit],
    queryFn: () => api("weather?display=" + encodeURIComponent(id)),
    enabled: online,
    refetchInterval: 900000,
    retry: 1,
  });
  const w: WeatherState = !c.location
    ? { setup: true }
    : weather.data
      ? {
          ...weather.data,
          stale: weather.data.stale || weather.isError || !online,
        }
      : null;
  function apply(data: Config) {
    set(data);
    try {
      localStorage.setItem(path, JSON.stringify(data));
    } catch {
      notify("Local cache full");
    }
  }
  async function save(data: Config) {
    try {
      apply(await api(path, data, "PUT"));
      switchTo("");
      open("");
      notify("Saved");
    } catch {
      notify("Unable to save · check connection and image size");
    }
  }
  function go(p: string) {
    last.current = Date.now();
    if (!pages.includes(p)) {
      open(p);
      return;
    }
    show(p);
    open("");
  }
  function step(n: number) {
    const next = pages[pages.indexOf(page) + n];
    if (next) go(next);
  }
  useEffect(() => {
    if (!msg) return;
    let timer = setTimeout(() => notify(""), msg === "Saved" ? 1800 : 6500);
    return () => clearTimeout(timer);
  }, [msg]);
  useEffect(() => {
    let el = dialog.current!;
    if (modal || locked) {
      notify((previous) => (previous === "Saved" ? "" : previous));
      el.showModal();
    } else el.close();
  }, [modal, locked]);

  useEffect(() => {
    let time = t.toTimeString().slice(0, 5),
      match = c.schedule.find((x) => x.time === time);
    if (match && !modal) switchTo(match.id);
  }, [t.getHours(), t.getMinutes()]);
  useEffect(() => {
    function touch() {
      last.current = Date.now();
    }
    function key(e: KeyboardEvent) {
      touch();
      if (
        document.querySelector("dialog.picker[open],dialog.bellPopup[open]") ||
        locked ||
        modal ||
        (e.target as HTMLElement).closest("[role=slider]") ||
        /INPUT|SELECT/.test((e.target as HTMLElement).tagName)
      )
        return;
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "Escape") go("Home");
    }
    let timer = setInterval(() => {
      if (
        document.querySelector("dialog.picker[open],dialog.bellPopup[open]") ||
        locked ||
        modal ||
        page === "Security" ||
        dragging ||
        document.hidden
      )
        return;
      let elapsed = (Date.now() - last.current) / 1000;
      if (c.idle && elapsed >= c.idle && page !== "Home") go("Home");
      else if (
        c.rotate &&
        elapsed >= c.rotate &&
        !afterDark(c.night, new Date().toTimeString().slice(0, 5)) &&
        !night
      )
        go(
          rotatingPages[
            (rotatingPages.indexOf(page) + 1) % rotatingPages.length
          ],
        );
    }, 500);
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", touch);
    return () => {
      clearInterval(timer);
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", touch);
    };
  }, [c, page, modal, locked, night, dragging]);
  const gestures = useGestures(
    page === "Home",
    !!modal || locked || !!bell.camera,
    step,
    open,
    preview,
  );
  return (
    <main
      className={
        night ? "Night" : theme({ ...f, template: "Studio" }, t.getHours())
      }
      style={
        {
          "--a": night ? "#ac5447" : f.accent,
        } as CSSProperties
      }
      {...gestures}
    >
      <PageDeck {...{ page, nearby, dragging }} background={backdrop(f)}>
        {(page, active) => {
          const ambient = page === "Home";
          return (
            <>
              <header className={ambient ? "" : "screenHeader"}>
                {page === "Weather" && <WeatherBack go={go} />}
                {!ambient && <h2>{page}</h2>}
                <div className="ml-auto row">
                  <button
                    className="status"
                    onClick={() => (online ? open("Plugins") : reconnect())}
                  >
                    <i className={online ? "live" : ""} />
                    {online ? "Connected" : "Offline · Retry"}
                  </button>
                  <button
                    aria-label="Settings"
                    onClick={() => open("Settings")}
                  >
                    <SlidersHorizontal />
                    <UpdateBadge online={online} />
                  </button>
                </div>
              </header>
              <div
                key={page}
                className={
                  "content " + (ambient ? "ambient" : "screen " + page)
                }
              >
                {ambient ? (
                  <FaceView {...{ f, s: visible(s, c), w, go, online }} />
                ) : page === "Weather" ? (
                  <Forecast
                    w={w}
                    location={c.location}
                    setup={() => open("Weather")}
                    retry={() => weather.refetch()}
                  />
                ) : page === "Security" ? (
                  <Security
                    bells={online ? s.doorbells : []}
                    paused={!active || !!bell.camera}
                    display={id}
                    setup={() =>
                      open(
                        s.health.Protect === "Disabled" &&
                          s.health.Gateway === "Configured"
                          ? "Gateway"
                          : "Protect",
                      )
                    }
                    list={s.cameras}
                    status={online ? s.health.Protect : "Server offline"}
                    ready={online && s.health.Gateway === "Configured"}
                  />
                ) : page === "Climate" ? (
                  online ? (
                    <Climate
                      sendClimate={sendClimate}
                      s={visible(s, c)}
                      notify={notify}
                      rooms={() => open("Rooms")}
                      add={() => open("SB")}
                    />
                  ) : (
                    <h2>Offline · reconnect to control climate</h2>
                  )
                ) : page === "Lights" ? (
                  online ? (
                    <Lights
                      colours={c.colours}
                      saveColours={async (colours) => {
                        const next = await api(path, { ...c, colours }, "PUT");
                        apply(config.parse(next));
                      }}
                      settings={(k) => open(k || "Plugins")}
                      s={visible(s, c)}
                      rooms={() => open("Rooms")}
                      connected={s.devices.length > 0}
                      notify={notify}
                    />
                  ) : (
                    <h2>Offline · reconnect to control devices</h2>
                  )
                ) : null}
              </div>
            </>
          );
        }}
      </PageDeck>
      {bell.camera && (
        <DoorbellPopup
          camera={bell.camera}
          key={bell.camera.id}
          dismiss={bell.dismiss}
        />
      )}
      <Navigation page={page} go={go} />
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!locked) open("");
        }}
      >
        {locked ? (
          <UnlockForm unlock={unlock} notify={notify} />
        ) : (
          modal && (
            <>
              {modal === "Navigation" ? (
                <div className="navSheet">
                  {" "}
                  <button
                    className="close"
                    aria-label="Close"
                    onClick={() => open("")}
                  >
                    <X />
                  </button>
                  <h2>Go to</h2>
                  <div>
                    <PageButtons page={page} go={go} />
                  </div>
                </div>
              ) : (
                <Editor
                  close={() => open("")}
                  fullscreen={
                    <button
                      className="ml-auto"
                      aria-label={full ? "Exit fullscreen" : "Fullscreen"}
                      onClick={() =>
                        void (
                          full
                            ? document.exitFullscreen()
                            : document.documentElement.requestFullscreen()
                        ).catch(() => notify("Fullscreen unavailable"))
                      }
                    >
                      {full ? <Minimize /> : <Maximize />}
                    </button>
                  }
                  initial={c}
                  tab={modal}
                  {...{ save, s, w, online, notify }}
                />
              )}
            </>
          )
        )}
        {msg && msg !== "Saved" && (modal || locked) && <output>{msg}</output>}
      </dialog>
      {msg && !modal && !locked && <output>{msg}</output>}
    </main>
  );
}
