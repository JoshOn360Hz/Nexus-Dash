import { useRef, useLayoutEffect } from "react";

export function useDrawer(
  modal: string,
  locked: boolean,
  open: (name: string) => void,
) {
  const dialog = useRef<HTMLDialogElement>(null);
  const motion = useRef<Animation | null>(null);
  const drag = useRef<{ opening: boolean; distance: number } | null>(null);

  function stop() {
    const slide = motion.current;
    if (!slide) return;
    slide.onfinish = null;
    slide.cancel();
    motion.current = null;
  }
  function translate(y: number) {
    return "translateY(" + y + "px)";
  }
  function settle(show: boolean, from: number) {
    const el = dialog.current!;
    stop();
    const to = show ? 0 : -el.offsetHeight;
    el.style.transform = translate(to);
    if (
      Math.abs(to - from) < 1 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      if (!show) open("");
      return;
    }
    const slide = el.animate(
      [{ transform: translate(from) }, { transform: translate(to) }],
      {
        duration: Math.min(
          280,
          120 + (160 * Math.abs(to - from)) / el.offsetHeight,
        ),
        easing: "cubic-bezier(.22,.7,.25,1)",
      },
    );
    motion.current = slide;
    slide.onfinish = () => {
      motion.current = null;
      if (!show) open("");
    };
  }
  function dismissSettings() {
    if (locked) return;
    drag.current = null;
    settle(false, dialog.current!.getBoundingClientRect().top);
  }
  function track(opening: boolean, distance: number) {
    const el = dialog.current!;
    if (!drag.current) {
      if (opening) open("Settings");
      stop();
    }
    drag.current = { opening, distance };
    if (el.open)
      el.style.transform = translate(
        Math.max(
          -el.offsetHeight,
          Math.min(0, (opening ? -el.offsetHeight : 0) + distance),
        ),
      );
  }
  function finish(cancel = false) {
    const state = drag.current;
    if (!state) return;
    drag.current = null;
    const el = dialog.current!;
    const travel = state.opening ? state.distance : -state.distance;
    const commit = !cancel && travel >= Math.min(82, innerHeight * 0.25);
    if (!el.open) {
      if (!commit) open("");
      return;
    }
    settle(commit === state.opening, el.getBoundingClientRect().top);
  }
  useLayoutEffect(() => {
    const el = dialog.current!;
    if (!modal || locked) {
      drag.current = null;
      if (locked) el.showModal();
      else el.close();
      return;
    }
    el.showModal();
    if (drag.current) track(true, drag.current.distance);
    else settle(true, -el.offsetHeight);
    return () => {
      stop();
      el.style.removeProperty("transform");
    };
  }, [modal, locked]);
  return { dialog, dismissSettings, track, finish };
}
