import { useRef, useEffect, type HTMLAttributes } from "react";

export function useGestures(
  ambient: boolean,
  blocked: boolean,
  step: (delta: number) => void,
  open: (name: string) => void,
): HTMLAttributes<HTMLElement> {
  const press = useRef({ x: 0, y: 0, timer: 0, block: false, down: false });
  useEffect(() => {
    const active = press.current;
    return () => clearTimeout(active.timer);
  }, []);
  return {
    onContextMenu: (e) => {
      if (ambient && !blocked) e.preventDefault();
    },
    onPointerDown: (e) => {
      press.current.block = false;
      if (
        blocked ||
        !e.isPrimary ||
        (e.target as HTMLElement).closest("input,select,dialog,[role=slider]")
      )
        return;
      press.current.down = true;
      press.current.x = e.clientX;
      press.current.y = e.clientY;
      if (ambient && !(e.target as HTMLElement).closest("header,footer"))
        press.current.timer = window.setTimeout(() => {
          press.current.block = true;
          open("Faces");
        }, 650);
    },
    onPointerMove: (e) => {
      if (
        press.current.down &&
        Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) >
          15
      ) {
        clearTimeout(press.current.timer);
        press.current.block = true;
      }
    },
    onPointerCancel: () => {
      press.current.down = false;
      clearTimeout(press.current.timer);
    },
    onPointerUp: (e) => {
      clearTimeout(press.current.timer);
      if (!press.current.down) return;
      press.current.down = false;
      let dx = e.clientX - press.current.x,
        dy = e.clientY - press.current.y;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        press.current.block = true;
        step(dx < 0 ? 1 : -1);
      } else if (press.current.y < 55 && dy > 70) {
        press.current.block = true;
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
