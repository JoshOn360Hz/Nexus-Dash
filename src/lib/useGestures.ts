import { useDragScroll } from "./useDragScroll";
import { useRef, useEffect, type HTMLAttributes } from "react";

export function useGestures(
  home: boolean,
  blocked: boolean,
  step: (delta: number) => void,
  open: (name: string) => void,
  preview: (direction: number) => void,
): HTMLAttributes<HTMLElement> {
  useDragScroll();
  const press = useRef({
    x: 0,
    y: 0,
    timer: 0,
    block: false,
    down: false,
    direction: 0,
  });
  useEffect(() => {
    const p = press.current;
    return () => clearTimeout(p.timer);
  }, []);
  function release(el: HTMLElement) {
    const p = press.current;
    clearTimeout(p.timer);
    p.down = false;
    if (p.direction) {
      el.style.removeProperty("--pull");
      el.style.removeProperty("--progress");
      preview(0);
      p.direction = 0;
    }
  }
  return {
    onContextMenu: (e) => {
      if (home && !blocked) e.preventDefault();
    },
    onPointerDown: (e) => {
      if (!e.isPrimary) return;
      const p = press.current;
      p.block = false;
      const target = e.target as Element;
      const strip = target.closest(".cameraRail,.equipment");
      if (strip && strip.scrollWidth > strip.clientWidth) return;
      if (
        blocked ||
        e.button !== 0 ||
        target.closest("input,select,dialog,[role=slider],footer,video")
      )
        return;
      p.down = true;
      p.x = e.clientX;
      p.y = e.clientY;
      if (home && !target.closest("header,.settingsPull"))
        p.timer = window.setTimeout(() => {
          p.block = true;
          p.down = false;
          open("Faces");
        }, 650);
    },
    onPointerMove: (e) => {
      const p = press.current;
      if (!p.down || !e.isPrimary) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      if (Math.hypot(dx, dy) < 12 && !p.direction) return;
      clearTimeout(p.timer);
      p.block = true;
      if (blocked) return release(e.currentTarget);
      if (!p.direction && Math.abs(dx) < Math.abs(dy) * 1.6) return;
      if (!p.direction) e.currentTarget.setPointerCapture(e.pointerId);
      const direction = dx < 0 ? 1 : -1;
      if (direction !== p.direction) {
        p.direction = direction;
        preview(direction);
      }
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        e.currentTarget.style.setProperty("--pull", dx + "px");
        e.currentTarget.style.setProperty(
          "--progress",
          String(-dx / innerWidth),
        );
      }
    },
    onPointerCancel: (e) => {
      if (e.isPrimary) release(e.currentTarget);
    },
    onPointerUp: (e) => {
      const p = press.current;
      if (!p.down || !e.isPrimary) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      release(e.currentTarget);
      if (blocked || (e.target as Element).closest("[data-mouse-dragging]"))
        return;
      if (
        Math.abs(dx) > Math.min(85, innerWidth * 0.14) &&
        Math.abs(dx) > Math.abs(dy) * 1.6
      ) {
        p.block = true;
        step(dx < 0 ? 1 : -1);
      } else if (p.y < 72 && dy > 55) {
        p.block = true;
        open("Settings");
      }
    },
    onClickCapture: (e) => {
      if (press.current.block && e.detail) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
  };
}
