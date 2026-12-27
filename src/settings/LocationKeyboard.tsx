import { useDialogExit } from "../lib/useDialogExit";
import {
  ArrowBigUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Delete,
  Search,
  Space,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

export type LocationField =
  "Room name" | "City" | "Place" | "Latitude" | "Longitude";
export function LocationKeyboard({
  field,
  initial,
  commit,
  cancel,
}: {
  field: LocationField;
  initial: string;
  commit: (value: string) => void;
  cancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const exit = useDialogExit(dialog, cancel);
  const input = useRef<HTMLInputElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const maxLength = field === "Room name" ? 50 : 80;
  const limit = field === "Latitude" ? 90 : field === "Longitude" ? 180 : 0;
  const [value, change] = useState(initial);
  const [numbers, toggle] = useState(!!limit);
  const [shift, capitalize] = useState(!initial);
  const keys = limit
    ? "1234567890-."
    : numbers
      ? "1234567890-.,'&()/"
      : "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const valid = limit
    ? /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) &&
      Math.abs(Number(value)) <= limit
    : field === "Room name"
      ? !!value.trim()
      : field !== "City" || value.trim().length >= 2;
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    input.current!.select();
    const row = strip.current!;
    function wheel(e: WheelEvent) {
      if (
        e.ctrlKey ||
        e.deltaX ||
        !e.deltaY ||
        row.scrollWidth <= row.clientWidth
      )
        return;
      e.preventDefault();
      row.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 40 : 1);
    }
    row.addEventListener("wheel", wheel, { passive: false });
    return () => {
      row.removeEventListener("wheel", wheel);
      modal.close();
    };
  }, []);
  function edit(text: string) {
    const el = input.current!;
    let from = el.selectionStart ?? value.length;
    const to = el.selectionEnd ?? from;
    if (!text && from === to) from = Math.max(0, from - 1);
    const next = value.slice(0, from) + text + value.slice(to);
    if (next.length > maxLength) return;
    change(next);
    capitalize(!next || /[ -]$/.test(next.slice(0, from + text.length)));
    el.focus({ preventScroll: true });
    requestAnimationFrame(() =>
      input.current?.setSelectionRange(from + text.length, from + text.length),
    );
  }
  function scroll(direction: number) {
    const row = strip.current!;
    row.scrollBy({
      left: direction * row.clientWidth * 0.8,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <dialog
      ref={dialog}
      className="locationKeyboard"
      aria-label={field + " keyboard"}
      onCancel={exit.onCancel}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) commit(value.trim());
        }}
        onMouseDown={(e) => {
          if ((e.target as Element).closest("button")) e.preventDefault();
        }}
      >
        <div className="keyEntry">
          <input
            ref={input}
            inputMode="none"
            aria-label={field}
            maxLength={maxLength}
            autoComplete="off"
            spellCheck={false}
            value={value}
            placeholder={field === "City" ? "Search city or town" : field}
            onChange={(e) => change(e.target.value)}
          />
          <button type="button" aria-label="Backspace" onClick={() => edit("")}>
            <Delete />
          </button>
          <button
            type="button"
            aria-label="Cancel keyboard"
            onClick={exit.dismiss}
          >
            <X />
          </button>
        </div>
        <div
          className="keyRow"
          data-layout={limit ? "coordinates" : numbers ? "symbols" : "letters"}
        >
          <button
            type="button"
            aria-label="Previous keys"
            onClick={() => scroll(-1)}
          >
            <ChevronLeft />
          </button>
          <div className="keyStrip" ref={strip}>
            {Array.from(keys).map((key) => (
              <button
                type="button"
                key={key}
                onClick={() => edit(shift ? key : key.toLowerCase())}
              >
                {shift ? key : key.toLowerCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Next keys"
            onClick={() => scroll(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="keyActions">
          {!limit && (
            <>
              <button
                type="button"
                onClick={() => {
                  toggle(!numbers);
                  strip.current!.scrollLeft = 0;
                }}
              >
                {numbers ? "ABC" : "123"}
              </button>
              {!numbers && (
                <button
                  type="button"
                  aria-label="Shift"
                  aria-pressed={shift}
                  onClick={() => capitalize(!shift)}
                >
                  <ArrowBigUp />
                </button>
              )}
              <button
                type="button"
                className="spaceKey"
                aria-label="Space"
                onClick={() => edit(" ")}
              >
                <Space />
                Space
              </button>
            </>
          )}
          {!!limit && (
            <small>
              {field} · −{limit} to {limit}
            </small>
          )}
          <button
            type="button"
            onClick={() => {
              change("");
              capitalize(true);
              input.current?.focus();
            }}
          >
            Clear
          </button>
          <button type="submit" disabled={!valid} className="primary">
            {field === "City" ? (
              <>
                <Search />
                Search
              </>
            ) : (
              <>
                <Check />
                Done
              </>
            )}
          </button>
        </div>
      </form>
    </dialog>
  );
}
