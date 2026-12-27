import { useLayoutEffect } from "react";
import type { Config } from "../../shared/contracts";

export function useCursor(mode: Config["cursor"]) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    let timer: number | undefined;
    function hide() {
      root.dataset.cursorHidden = "true";
    }
    function activity(event?: PointerEvent) {
      window.clearTimeout(timer);
      if (event?.pointerType === "touch") return hide();
      delete root.dataset.cursorHidden;
      timer = window.setTimeout(hide, 3000);
    }

    if (mode === "Always hidden") hide();
    if (mode === "Auto") {
      activity();
      window.addEventListener("pointermove", activity, true);
      window.addEventListener("pointerdown", activity, true);
    }
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointermove", activity, true);
      window.removeEventListener("pointerdown", activity, true);
      delete root.dataset.cursorHidden;
    };
  }, [mode]);
}
