import { useEffect, useState } from "react";

export function useTime(seconds = false) {
  let [now, set] = useState(() => new Date());
  useEffect(() => {
    let id: number;
    function tick() {
      let period = seconds ? 1000 : 60000;
      set(new Date());
      id = window.setTimeout(tick, period - (Date.now() % period) + 20);
    }
    tick();
    return () => clearTimeout(id);
  }, [seconds]);
  return now;
}
