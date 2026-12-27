import { useEffect } from "react";

function findScroller(target: Element, horizontal: boolean) {
  for (
    let el: HTMLElement | null = target.closest("*");
    el;
    el = el.parentElement
  ) {
    const style = getComputedStyle(el);
    const space = horizontal
      ? el.scrollWidth - el.clientWidth
      : el.scrollHeight - el.clientHeight;
    if (
      space > 1 &&
      ["auto", "scroll"].includes(
        horizontal ? style.overflowX : style.overflowY,
      )
    )
      return el;
  }
}
export function useDragScroll() {
  useEffect(() => {
    let start:
      { target: Element; x: number; y: number; id: number } | undefined;
    let drag:
      { el: HTMLElement; horizontal: boolean; offset: number } | undefined;
    let suppress = false;
    function end() {
      if (drag) delete drag.el.dataset.mouseDragging;
      start = drag = undefined;
    }
    function down(e: PointerEvent) {
      end();
      suppress = false;
      if (
        e.pointerType !== "mouse" ||
        e.button !== 0 ||
        !(e.target instanceof Element) ||
        e.target.closest(
          "input,textarea,select,video,[role=slider],.wheel,.dimmer,.drawerGrip,.tabHandle,footer,[contenteditable]",
        )
      )
        return;
      start = { target: e.target, x: e.clientX, y: e.clientY, id: e.pointerId };
    }
    function move(e: PointerEvent) {
      if (!start || e.pointerId !== start.id) return;
      if (!e.buttons) return end();
      const dx = start.x - e.clientX,
        dy = start.y - e.clientY;
      if (!drag) {
        if (Math.hypot(dx, dy) < 8) return;
        const horizontal = Math.abs(dx) > Math.abs(dy);
        const el = findScroller(start.target, horizontal);
        if (!el) return end();
        drag = {
          el,
          horizontal,
          offset: horizontal ? el.scrollLeft : el.scrollTop,
        };
        el.dataset.mouseDragging = "true";
        el.setPointerCapture(e.pointerId);
        suppress = true;
      }
      const { el, horizontal, offset } = drag;
      if (horizontal) el.scrollLeft = offset + dx;
      else el.scrollTop = offset + dy;
      e.stopPropagation();
    }
    function click(e: MouseEvent) {
      if (suppress && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        suppress = false;
      }
    }
    function nativeDrag(e: DragEvent) {
      if (start) e.preventDefault();
    }
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    window.addEventListener("pointerdown", down, options);
    window.addEventListener("pointermove", move, options);
    window.addEventListener("pointerup", end, { signal: controller.signal });
    window.addEventListener("pointercancel", end, options);
    window.addEventListener("blur", end, { signal: controller.signal });
    window.addEventListener("click", click, options);
    window.addEventListener("dragstart", nativeDrag, options);
    return () => {
      controller.abort();
      end();
    };
  }, []);
}
