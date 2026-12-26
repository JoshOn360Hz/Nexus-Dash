import { useLayoutEffect, useRef } from "react";

export function useSectionRail(hidden: boolean) {
  const rail = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (hidden) return;
    const el = rail.current!;
    const track = indicator.current!;
    const thumb = track.firstElementChild as HTMLElement;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let stops: number[] = [];
    let destination: number | undefined;
    let timer: number;
    function sync() {
      const max = el.scrollWidth - el.clientWidth;
      track.hidden = max <= 1;
      if (max <= 1) return;
      const fraction = el.clientWidth / el.scrollWidth;
      thumb.style.width = fraction * 100 + "%";
      thumb.style.transform =
        "translateX(" + (100 * el.scrollLeft) / el.clientWidth + "%)";
    }
    function measure() {
      const cards = Array.from(el.children) as HTMLElement[];
      const max = el.scrollWidth - el.clientWidth;
      stops = cards
        .map((card) => card.offsetLeft - cards[0].offsetLeft)
        .filter((x) => x < max);
      stops.push(max);
      destination = undefined;
      sync();
    }
    function slide(left: number) {
      el.scrollTo({ left, behavior: motion.matches ? "instant" : "smooth" });
    }
    function wheel(e: WheelEvent) {
      if (e.ctrlKey || e.deltaX || !e.deltaY || stops.length < 2) return;
      e.preventDefault();
      el.dataset.manual = "true";
      const from = destination ?? el.scrollLeft;
      const next =
        e.deltaY > 0
          ? stops.find((x) => x > from + 1)
          : stops
              .slice()
              .reverse()
              .find((x) => x < from - 1);
      if (next === undefined) return;
      destination = next;
      slide(next);
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        destination = undefined;
      }, 500);
    }
    function press(e: PointerEvent) {
      destination = undefined;
      if (e.pointerType === "mouse") el.dataset.manual = "true";
      else delete el.dataset.manual;
    }
    function release() {
      if (!el.dataset.mouseDragging || !stops.length) return;
      const x = el.scrollLeft;
      slide(
        stops.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)),
      );
    }
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    if (el.firstElementChild) resize.observe(el.firstElementChild);
    el.addEventListener("scroll", sync);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", press);
    el.addEventListener("pointerup", release);
    measure();
    return () => {
      clearTimeout(timer);
      resize.disconnect();
      el.removeEventListener("scroll", sync);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", press);
      el.removeEventListener("pointerup", release);
    };
  }, [hidden]);
  return { rail, indicator };
}
