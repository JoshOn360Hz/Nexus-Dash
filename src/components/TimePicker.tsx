import { Minus, Plus } from "lucide-react";
import { Choice } from "./Choice";

export function TimePicker({
  value,
  change,
}: {
  value: string;
  change: (v: string) => void;
}) {
  let [h, m] = value.split(":");
  function column(
    v: string,
    n: number,
    title: string,
    update: (v: string) => void,
  ) {
    let opts = Array.from({ length: n }, (_, i) => String(i).padStart(2, "0"));
    return (
      <div className="time">
        <button
          aria-label={"Decrease " + title}
          onClick={() => update(opts[(+v + n - 1) % n])}
        >
          <Minus />
        </button>
        <Choice title={title} value={v} options={opts} change={update} />
        <button
          aria-label={"Increase " + title}
          onClick={() => update(opts[(+v + 1) % n])}
        >
          <Plus />
        </button>
      </div>
    );
  }
  return (
    <div className="timepair">
      {column(h, 24, "Hour", (x) => change(x + ":" + m))}:
      {column(m, 60, "Minute", (x) => change(h + ":" + x))}
    </div>
  );
}
