import { useCursor } from "./lib/useCursor";
import { SetupGuide } from "./onboarding/SetupGuide";
import { useAutosave } from "./settings/useAutosave";
import { useDrawer } from "./settings/useDrawer";
import { usePages, PageDeck } from "./components/PageDeck";
import { DoorbellPopup, useDoorbell } from "./security/DoorbellPopup";
import { ArrowDownToLine } from "lucide-react";
import { useUpdateAvailable } from "./settings/UpdateSettings";
import { useClimateCommands } from "./climate/useClimateCommands";
import { useQuery } from "@tanstack/react-query";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { type Config, afterDark, config, defaults } from "../shared/contracts";
import type { WeatherState } from "../shared/weather";
import { FaceView } from "./ambient/FaceView";
import { accentInk, backdrop, theme } from "./ambient/theme";
import { Climate } from "./climate/Climate";
import { Navigation } from "./components/Navigation";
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
  let [saved, set] = useState(cached),
    [modal, open] = useState(setupProtect ? "Protect" : ""),
    [msg, notify] = useState(""),
    [scheduled, switchTo] = useState(""),
    t = useTime(),
    last = useRef(Date.now());
  const {
    locked,
    online,
    s: snapshot,
    reconnect,

    unlock,
  } = useConnection(path, apply);
  const updateAvailable = useUpdateAvailable(online);
  const { draft, change, saveColours } = useAutosave(
    path,
    !!modal,
    apply,
    notify,
  );
  const c = draft ?? saved;
  useCursor(c.cursor);
  const pages = ["Weather", ...c.tabOrder];
  const rotatingPages: string[] = c.tabOrder.filter(
    (name) => name !== "Security",
  );
  const { page, nearby, dragging, show, preview } = usePages(
    setupProtect ? "Security" : "Home",
    pages,
  );
  const [guide, setGuide] = useState(false);
  const started = useRef(setupProtect);
  useEffect(() => {
    if (online && !locked && !started.current) {
      started.current = true;
      if (c.needsSetup) setGuide(true);
    }
  }, [online, locked, c.needsSetup]);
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
    enabled: online && !draft,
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
  const drawer = useDrawer(modal, locked, open);
  const { dialog, dismissSettings } = drawer;
  function save(data: Config) {
    change(data);
    switchTo("");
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
    let timer = setTimeout(() => notify(""), 6500);
    return () => clearTimeout(timer);
  }, [msg]);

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
        guide ||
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
        guide ||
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
  }, [c, page, modal, locked, night, dragging, guide]);
  const gestures = useGestures(
    page === "Home",
    guide || !!modal || locked || !!bell.camera,
    step,
    open,
    preview,
    drawer,
  );
  return (
    <main
      className={
        night ? "Night" : theme({ ...f, template: "Studio" }, t.getHours())
      }
      style={
        {
          "--on-accent": accentInk(night ? "#ac5447" : f.accent),
          "--a": night ? "#ac5447" : f.accent,
        } as CSSProperties
      }
      {...gestures}
    >
      <button
        className="settingsPull"
        aria-label="Settings"
        onClick={() => open("Settings")}
      >
        <i />
      </button>
      <PageDeck {...{ pages, page, nearby, dragging }} background={backdrop(f)}>
        {(page, active) => {
          const ambient = page === "Home";
          return (
            <>
              <header className={ambient ? "" : "screenHeader"}>
                {!ambient && <h2>{page}</h2>}
                <div className="ml-auto row">
                  <button
                    className="status"
                    onClick={() => (online ? open("Plugins") : reconnect())}
                  >
                    <i className={online ? "live" : ""} />
                    {online ? "Connected" : "Offline · Retry"}
                  </button>
                  {updateAvailable && (
                    <button
                      className="updateShortcut"
                      aria-label="Update available"
                      onClick={() => open("Updates")}
                    >
                      <ArrowDownToLine />
                    </button>
                  )}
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
                      saveColours={(colours) => saveColours({ ...c, colours })}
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
      <Navigation page={page} go={go} order={c.tabOrder} guiding={guide} />
      <dialog
        aria-label={locked ? "Unlock" : "Settings"}
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!locked) dismissSettings();
        }}
      >
        {locked ? (
          <UnlockForm unlock={unlock} notify={notify} />
        ) : (
          modal && (
            <Editor
              replay={() => {
                go("Home");
                setGuide(true);
              }}
              close={dismissSettings}
              initial={c}
              pending={!!draft}
              tab={modal}
              {...{ save, s, w, online, notify }}
            />
          )
        )}
        {msg && (modal || locked) && <output>{msg}</output>}
      </dialog>
      {guide && !locked && (
        <SetupGuide
          c={c}
          save={save}
          go={go}
          finish={() => {
            if (c.needsSetup) save({ ...c, needsSetup: false });
            go("Home");
            setGuide(false);
          }}
        />
      )}
      {msg && !modal && !locked && <output>{msg}</output>}
    </main>
  );
}
