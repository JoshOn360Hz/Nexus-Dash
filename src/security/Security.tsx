import { DoorbellVideo } from "./DoorbellVideo";
import {
  ArrowLeft,
  ArrowRight,
  Cctv,
  ChevronRight,
  PlugZap,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useState } from "react";
import { type Camera, cameras } from "../../shared/contracts";
import { GatewayVideo } from "./GatewayVideo";
import { ProtectVideo } from "./ProtectVideo";

export function Security({
  bells = [],
  paused,
  display,
  ready,
  setup,
  list,
  status,
}: {
  bells?: Camera[];
  paused?: boolean;
  ready: boolean;
  setup: () => void;
  display: string;
  list?: Camera[];
  status?: string;
}) {
  const storageKey = "security.camera." + display;
  const [selected, select] = useState(() => {
    try {
      return localStorage.getItem(storageKey) || "";
    } catch {
      return "";
    }
  });
  const [mute, set] = useState(true),
    [page, setPage] = useState(0);
  const direct = !!status && status !== "Disabled";
  const base = direct
    ? list || []
    : ready
      ? cameras.map((name, i) => ({ id: String(i), name, online: true }))
      : [];

  const rows = [...base, ...bells];
  const saved = rows.findIndex((c) => c.id === selected);
  const i =
    saved >= 0
      ? saved
      : Math.max(
          0,
          rows.findIndex((c) => c.online),
        );
  const others = rows.map((_, k) => k).filter((k) => k !== i);
  const pages = Math.max(1, Math.ceil(others.length / 3));
  const current = Math.min(page, pages - 1);
  function pick(id: string) {
    select(id);
    set(true);
    try {
      localStorage.setItem(storageKey, id);
    } catch {
      /* Session-only selection. */
    }
  }
  function feed(k: number) {
    if (paused) return null;
    if (k >= base.length)
      return <DoorbellVideo key={rows[k].id} id={rows[k].id} muted={mute} />;
    return direct ? (
      <ProtectVideo key={rows[k].id} camera={rows[k]} focus muted={mute} />
    ) : (
      <GatewayVideo key={k} i={k} focus muted={mute} />
    );
  }
  if (!rows.length)
    return (
      <div className="empty protectIntro">
        <Cctv />
        <h2>{direct ? status : "Connect UniFi Protect"}</h2>
        <p>
          {direct
            ? "Check the console connection and camera permissions."
            : "Discover cameras on your local console with a Protect API key."}
        </p>
        <button className="primary" onClick={setup}>
          <PlugZap />
          {direct ? "Manage Protect" : "Connect Protect"}
        </button>
      </div>
    );

  return (
    <div className="watchDesk">
      <div className="watchMain">{feed(i)}</div>
      <section className="watchPanel">
        <div className="watchTitle">
          <div>
            <small>
              <Cctv />
              Camera {String(i + 1).padStart(2, "0")}
            </small>
            <h2>{rows[i].name}</h2>
          </div>
          <button
            aria-label={mute ? "Unmute" : "Mute"}
            onClick={() => set(!mute)}
          >
            {mute ? <VolumeX /> : <Volume2 />}
          </button>
          <button
            aria-label={direct ? "Manage Protect" : "Manage gateway"}
            onClick={setup}
          >
            <SlidersHorizontal />
          </button>
        </div>
        {others.length > 0 && (
          <>
            <div className="watchNav">
              <strong>Other cameras</strong>
              {pages > 1 && (
                <>
                  <button
                    aria-label="Previous cameras"
                    disabled={!current}
                    onClick={() => setPage(current - 1)}
                  >
                    <ArrowLeft />
                  </button>
                  <small>
                    {current + 1} / {pages}
                  </small>
                  <button
                    aria-label="Next cameras"
                    disabled={current === pages - 1}
                    onClick={() => setPage(current + 1)}
                  >
                    <ArrowRight />
                  </button>
                </>
              )}
            </div>
            <div className="watchStrip">
              {others.slice(current * 3, current * 3 + 3).map((k) => (
                <button
                  key={rows[k].id}
                  aria-label={"View " + rows[k].name}
                  onClick={() => pick(rows[k].id)}
                >
                  <CameraPreview
                    camera={rows[k]}
                    direct={direct}
                    bell={k >= base.length}
                  />
                  <span>
                    <b>{rows[k].name}</b>
                    <ChevronRight />
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function CameraPreview({
  camera,
  bell,
  direct,
}: {
  camera: Camera;
  bell: boolean;
  direct: boolean;
}) {
  const [stamp, refresh] = useState(Date.now);
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!camera.online) return;
    const update = () => {
      if (!document.hidden) refresh(Date.now());
    };
    const timer = window.setInterval(update, bell ? 60000 : 5000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [camera.online, bell]);
  const path = bell
    ? "/api/doorbells/"
    : direct
      ? "/api/protect/snapshot/"
      : "/api/feed/snapshot/";
  return (
    <div className="feed">
      {camera.online && (
        <img
          alt=""
          hidden={failed}
          src={
            path +
            encodeURIComponent(camera.id) +
            (bell ? "/snapshot" : "") +
            "?t=" +
            stamp
          }
          onLoad={() => fail(false)}
          onError={() => fail(true)}
        />
      )}
      {(!camera.online || failed) && <Cctv />}
      <small>
        {!camera.online ? "Offline" : failed ? "Unavailable" : "Snapshot"}
      </small>
    </div>
  );
}
