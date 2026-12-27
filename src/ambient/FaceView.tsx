import { Clock } from "./Clock";
import { widgetCount } from "./theme";
import { Widget, type WidgetProps } from "./Widget";

export function FaceView(props: WidgetProps) {
  let { f } = props,
    n = widgetCount(f.template),
    slots = f.slots.slice(0, n).filter((x) => x !== "None");
  return (
    <section
      key={f.id + ":" + f.template}
      className={"face " + f.template + " " + (!slots.length ? f.position : "")}
    >
      <Clock f={f} />
      {!!slots.length && (
        <div className="widgets">
          {slots.map((name, i) => (
            <Widget key={i} {...props} name={name} />
          ))}
        </div>
      )}
    </section>
  );
}
