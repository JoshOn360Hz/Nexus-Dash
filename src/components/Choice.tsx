import {
  Calendar,
  Cctv,
  Check,
  ChevronDown,
  CircleMinus,
  Clock3,
  CloudSun,
  Fan,
  Image,
  Lightbulb,
  Monitor,
  Moon,
  Mountain,
  Snowflake,
  Square,
  Sun,
  Sunset,
  Thermometer,
  Wind,
  X,
} from "lucide-react";
import { useRef, type ReactNode } from "react";

const glyphs: Record<string, typeof Sun> = {
  Weather: CloudSun,
  "Next hour": Clock3,
  "Room temperature": Thermometer,
  Climate: Snowflake,
  "Air quality": Wind,
  Purifier: Fan,
  Lights: Lightbulb,
  Security: Cctv,
  Date: Calendar,
  "Sunrise & sunset": Sunset,
  None: CircleMinus,
  Dark: Moon,
  Light: Sun,
  Adaptive: Monitor,
  OLED: Square,
  Photo: Image,
  Alpine: Mountain,
  Solid: Square,
};
function Glyph({ name }: { name: string }) {
  let Icon = Object.hasOwn(glyphs, name) ? glyphs[name] : null;
  return Icon ? <Icon /> : null;
}
type Options<T extends string> = {
  children?: ReactNode;
  title: string;
  value: T;
  options: readonly T[];
  change: (v: T) => void;
  label?: (v: T) => string;
};
export function Choice<T extends string>({
  title,
  value,
  options,
  change,
  children,
  label = (x) => x,
}: Options<T>) {
  let ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="choice"
        aria-label={title + " · " + (label(value) || "Choose")}
        onClick={() => {
          ref.current!.showModal();
          ref
            .current!.querySelector<HTMLElement>("[aria-pressed=true]")
            ?.focus();
        }}
      >
        {children ?? (
          <>
            <Glyph name={value} />
            {label(value) || "Choose"}
            <ChevronDown />
          </>
        )}
      </button>
      <dialog
        ref={ref}
        className={
          "picker " +
          (title.startsWith("Slot")
            ? "slotPicker"
            : title === "Hour" || title === "Minute"
              ? "numbers"
              : "")
        }
        onCancel={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (e.target === ref.current) ref.current.close();
        }}
      >
        <div>
          <div className="row">
            <h2>{title.startsWith("Slot") ? "Choose a widget" : title}</h2>
            {title.startsWith("Slot") && <small>{title}</small>}
            <button
              className="ml-auto"
              aria-label="Dismiss"
              onClick={() => ref.current!.close()}
            >
              <X />
            </button>
          </div>
          <div className="choices">
            {options.map((x) => (
              <button
                key={x}
                aria-pressed={x === value}
                onClick={() => {
                  change(x);
                  ref.current!.close();
                }}
              >
                <Glyph name={x} />
                <span>{label(x)}</span>
                {x === value && <Check />}
              </button>
            ))}
          </div>
        </div>
      </dialog>
    </>
  );
}
