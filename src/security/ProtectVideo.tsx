import { VideoOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Camera } from "../../shared/contracts";
import { playLive } from "./live";

export function ProtectVideo({
  camera,
  focus = false,
  muted = true,
}: {
  camera: Camera;
  focus?: boolean;
  muted?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [status, set] = useState("Connecting");
  const [still, show] = useState("");
  const [stamp, stampAt] = useState("");
  useEffect(() => {
    const el = video.current!;
    if (!camera.online) {
      set("Camera offline");
      show("");
      return;
    }
    const id = encodeURIComponent(camera.id);
    let compatible = false;
    let controller: AbortController | undefined;
    let retry = 0,
      snapshot = 0,
      watch = 0,
      attempts = 0,
      active = false,
      last = -1;
    function stop() {
      active = false;
      controller?.abort();
      clearTimeout(retry);
      clearInterval(watch);
      clearInterval(snapshot);
      el.onplaying = el.onerror = el.onwaiting = null;
      el.pause();
      el.removeAttribute("src");
      el.load();
      show("");
    }
    function start() {
      stop();
      if (document.hidden) return;
      active = true;
      last = -1;
      set("Connecting");
      function fallback() {
        if (!active) return;
        stop();
        if (focus && !compatible) {
          compatible = true;
          retry = window.setTimeout(start, 0);
          return;
        }
        set("Live unavailable");
        function tick() {
          show("/api/protect/snapshot/" + id + "?t=" + Date.now());
        }
        tick();
        snapshot = window.setInterval(tick, 5000);
        retry = window.setTimeout(
          start,
          Math.min(120000, 30000 * 2 ** attempts++),
        );
      }
      el.onerror = fallback;
      el.onplaying = () => {
        if (active) {
          attempts = 0;
          set("Live");
        }
      };
      el.onwaiting = () => {
        if (active) set("Buffering");
      };
      controller = new AbortController();
      const signal = controller.signal;
      void playLive(
        el,
        "/api/protect/live/" +
          id +
          "?focus=" +
          Number(focus) +
          "&h264=" +
          Number(compatible),
        signal,
      ).catch(() => {
        if (!signal.aborted) fallback();
      });

      watch = window.setInterval(() => {
        if (!signal.aborted && el.currentTime <= last) fallback();
        else last = el.currentTime;
      }, 8000);
    }
    start();
    document.addEventListener("visibilitychange", start);
    return () => {
      document.removeEventListener("visibilitychange", start);
      stop();
    };
  }, [camera.id, camera.online, focus]);
  return (
    <div className="feed">
      <video ref={video} muted={muted} playsInline autoPlay />
      {still && (
        <img
          src={still}
          alt=""
          onLoad={() => {
            set("Snapshot");
            stampAt(new Date().toLocaleTimeString());
          }}
          onError={() => {
            show("");
            set("Live unavailable");
          }}
        />
      )}
      {!["Live", "Snapshot"].includes(status) && <VideoOff />}
      <small>
        {status}
        {status === "Snapshot" ? " · " + stamp : ""}
      </small>
    </div>
  );
}
