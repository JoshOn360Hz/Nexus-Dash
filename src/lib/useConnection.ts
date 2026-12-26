import { useEffect, useEffectEvent, useRef, useState } from "react";
import { type Config, config, type Snapshot } from "../../shared/contracts";
import { api } from "./api";

const empty: Snapshot = { devices: [], health: {} };
export function useConnection(path: string, apply: (data: Config) => void) {
  const [locked, lock] = useState(false),
    [online, connect] = useState(false),
    [s, snapshot] = useState(empty),
    [retry, restart] = useState(0),
    [full, max] = useState(false);
  const version = useRef<string | undefined>(undefined);
  const applyConfig = useEffectEvent(apply);
  useEffect(() => {
    let disposed = false,
      ws: WebSocket | undefined,
      timer = 0,
      count = 0;
    function auth() {
      lock(true);
    }
    function fullscreen() {
      max(!!document.fullscreenElement);
    }
    window.addEventListener("locked", auth);
    document.addEventListener("fullscreenchange", fullscreen);
    async function start() {
      try {
        let data = await api(path);
        if (disposed) return;
        applyConfig(config.parse(data));
        ws = new WebSocket(
          (location.protocol === "https:" ? "wss://" : "ws://") +
            location.host +
            "/api/events",
        );
        ws.onmessage = (e) => {
          const next = JSON.parse(e.data);
          if (next.revision) {
            if (version.current && version.current !== next.revision)
              return location.reload();
            version.current = next.revision;
          }
          snapshot(next);
          connect(true);
          count = 0;
        };
        ws.onclose = again;
      } catch {
        again();
      }
    }
    function again() {
      if (disposed) return;
      connect(false);
      timer = window.setTimeout(start, Math.min(30000, 1000 * 2 ** count++));
    }
    if (!locked) void start();
    return () => {
      disposed = true;
      clearTimeout(timer);
      ws?.close();
      window.removeEventListener("locked", auth);
      document.removeEventListener("fullscreenchange", fullscreen);
    };
  }, [retry, locked, path]);
  return {
    locked,
    online,
    s,
    full,
    reconnect: () => restart((n) => n + 1),
    unlock: () => lock(false),
  };
}
