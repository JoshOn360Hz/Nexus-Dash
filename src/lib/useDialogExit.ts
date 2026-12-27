import { useEffect, useRef, type RefObject, type SyntheticEvent } from "react";

// For conditionally rendered dialogs. Keep the modal in the top layer until
// the exit finishes, so taps cannot fall through to dashboard controls.
export function useDialogExit(
  ref: RefObject<HTMLDialogElement | null>,
  close: () => void,
) {
  const animation = useRef<Animation | null>(null);
  useEffect(() => () => animation.current?.cancel(), []);
  function dismiss() {
    const el = ref.current;
    if (animation.current) return;
    if (!el?.open || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return close();
    el.inert = true;
    const exit = el.animate(
      [
        {
          opacity: getComputedStyle(el).opacity,
          translate: getComputedStyle(el).translate,
        },
        { opacity: 0, translate: "0 8px" },
      ],
      { duration: 135, easing: "ease-in", fill: "forwards" },
    );
    animation.current = exit;
    exit.onfinish = close;
  }
  function onCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.stopPropagation();
    event.preventDefault();
    dismiss();
  }
  return { dismiss, onCancel };
}
