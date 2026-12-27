import { useEffect, useRef, useState } from "react";
import { config, type Config } from "../../shared/contracts";
import { api } from "../lib/api";

// Keep pending edits above the drawer so closing it cannot discard a write.
export function useAutosave(
  path: string,
  editing: boolean,
  apply: (c: Config) => void,
  notify: (message: string) => void,
) {
  const [draft, stage] = useState<Config>();
  const queue = useRef(Promise.resolve());
  const latest = useRef<Config | undefined>(undefined);
  const timer = useRef(0);
  function persist(next: Config) {
    const write = queue.current.then(async () => {
      const saved = config.parse(await api(path, next, "PUT"));
      apply(saved);
      if (latest.current === next) {
        latest.current = undefined;
        stage(undefined);
      }
    });
    queue.current = write.catch(() => {});
    return write;
  }
  function flush() {
    clearTimeout(timer.current);
    const next = latest.current;
    if (!next) return;
    timer.current = 0;
    void persist(next).catch(() => {
      if (latest.current !== next) return;
      notify("Settings not saved · retrying");
      timer.current = window.setTimeout(flush, 5000);
    });
  }
  function change(next: Config) {
    latest.current = next;
    stage(next);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 350);
  }
  useEffect(() => {
    if (!editing && timer.current) flush();
  }, [editing]);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function saveColours(next: Config) {
    clearTimeout(timer.current);
    timer.current = 0;
    const previous = latest.current;
    latest.current = next;
    stage(next);
    try {
      await persist(next);
    } catch (error) {
      if (latest.current === next) {
        latest.current = previous;
        stage(previous);
        if (previous) flush();
      }
      throw error;
    }
  }
  return { draft, change, saveColours };
}
