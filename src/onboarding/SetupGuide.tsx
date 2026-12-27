import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  Search,
  House,
  Lightbulb,
  Thermometer,
  Cctv,
  SlidersHorizontal,
  Plug,
  PanelsTopLeft,
  Palette,
  CloudSun,
} from "lucide-react";
import type { Config } from "../../shared/contracts";
import { LocationKeyboard } from "../settings/LocationKeyboard";
import { api } from "../lib/api";
import "./guide.css";

type Place = Pick<Config, "location" | "lat" | "lon">;
type Props = {
  c: Config;
  save: (c: Config) => void;
  go: (name: string) => void;
  finish: () => void;
};

function Location({ c, save }: Pick<Props, "c" | "save">) {
  const [keyboard, type] = useState(false);
  const [query, search] = useState("");
  const [results, setResults] = useState<Place[]>([]);
  const [status, report] = useState("");
  async function find(term: string) {
    type(false);
    search(term);
    setResults([]);
    report("Searching…");
    try {
      const list: Place[] = await api("places?q=" + encodeURIComponent(term));
      setResults(list);
      report(list.length ? "" : "No matches. Try a nearby town.");
    } catch {
      report("Search unavailable. Try again or set up Weather later.");
    }
  }
  return (
    <div className="guidePlace">
      <button className="findPlace" onClick={() => type(true)}>
        <Search />
        {query || c.location || "Search city or town"}
      </button>
      {status && <small role="status">{status}</small>}
      {results.length > 0 ? (
        <div className="guideResults">
          {results.map((place, i) => (
            <button
              key={i}
              onClick={() => {
                save({
                  ...c,
                  location: place.location,
                  lat: place.lat,
                  lon: place.lon,
                });
                search("");
                setResults([]);
              }}
            >
              <MapPin />
              {place.location}
            </button>
          ))}
        </div>
      ) : (
        <div className="guideUnits">
          {["Celsius", "Fahrenheit"].map((unit, i) => (
            <button
              key={unit}
              aria-pressed={c.fahrenheit === !!i}
              onClick={() => save({ ...c, fahrenheit: !!i })}
            >
              {unit}
            </button>
          ))}
        </div>
      )}
      {keyboard && (
        <LocationKeyboard
          field="City"
          initial={query}
          cancel={() => type(false)}
          commit={find}
        />
      )}
    </div>
  );
}
function steps(first: string) {
  return [
    {
      title: "Welcome to Nexus",
      Icon: House,
      body: "Set your local weather, then take a quick tour of your display.",
      page: "Home",
      target: "",
    },
    {
      title: "Local weather",
      Icon: MapPin,
      body: "Choose a town and temperature unit. You can change these later in Settings.",
      page: "Home",
      target: "",
    },
    {
      title: "Your dashboard",
      Icon: House,
      body: "Tap a tab or swipe sideways to switch pages. The dock hides after five seconds. Touch the screen to bring it back.",
      page: "Home",
      target: "footer nav",
    },
    {
      title: "Weather",
      Icon: CloudSun,
      body:
        "Swipe right from " +
        first +
        " to see the forecast. Tap a day for its hourly outlook. Swipe left to go back.",
      page: "Weather",
      target: ".pagePane:not([inert]) :is(.week,.empty .row)",
    },
    {
      title: "Lights",
      Icon: Lightbulb,
      body: "Tap the power button, drag the brightness bar or tap a bulb to pick a colour. Use the room filter to narrow the list.",
      page: "Lights",
      target: 'nav [aria-label="Lights"]',
    },
    {
      title: "Climate",
      Icon: Thermometer,
      body: "Choose your AC or purifier, then drag the dial or tap a mode. Controls depend on your devices.",
      page: "Climate",
      target: 'nav [aria-label="Climate"]',
    },
    {
      title: "Security",
      Icon: Cctv,
      body: "Tap a camera to watch it live. Swipe through the other cameras. Your last selection is remembered.",
      page: "Security",
      target: 'nav [aria-label="Security"]',
    },
    {
      title: "Open settings",
      Icon: SlidersHorizontal,
      body: "Pull down from the top edge or tap this handle. Swipe up from the bottom handle to close Settings.",
      page: "Home",
      target: ".settingsPull",
    },
    ...[
      {
        name: "Faces",
        Icon: Palette,
        body: "Choose your clock, wallpaper, accent and widgets. Display changes save automatically.",
      },
      {
        name: "Plugins",
        Icon: Plug,
        body: "Connect lights, climate devices and cameras. To enter credentials from your phone scan the QR code or follow the on-screen instructions.",
      },
      { 
        name: "Navigation",
        Icon: PanelsTopLeft,
        body: "Drag tabs into your preferred order or use the arrows. Come back here to replay the tour.",
      },
    ].map(({ name, Icon, body }) => ({
      title: name,
      Icon,
      body,
      page: "Settings",
      target: '.sectionCards button[aria-label="' + name + '"]',
    })),
  ];
}

export function SetupGuide({ c, save, go, finish }: Props) {
  const [index, setIndex] = useState(0);
  const tour = steps(c.tabOrder[0]);
  const { Icon, title, body, target, page } = tour[index];
  const ref = useRef<HTMLDialogElement>(null);
  const ring = useRef<HTMLButtonElement>(null);
  const intro = index < 2;
  function visit(next: number) {
    if (next === tour.length) return finish();
    go(tour[next].page);
    setIndex(next);
  }
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.querySelector<HTMLButtonElement>(".guideActions .primary")?.focus({
      preventScroll: true,
    });
    return () => el.close();
  }, [page]);
  useEffect(() => {
    const el = ref.current!,
      box = ring.current!;
    const focus = target ? document.querySelector<HTMLElement>(target) : null;
    if (!focus) return;
    if (page === "Settings")
      focus.scrollIntoView({
        inline: "start",
        block: "nearest",
        behavior: "instant",
      });
    let frame = 0;
    const until = performance.now() + 520;
    function measure() {
      cancelAnimationFrame(frame);
      const r = focus!.getBoundingClientRect();
      if (!r.width || !r.height) return;
      Object.assign(box.style, {
        left: r.left + "px",
        top: r.top + "px",
        width: r.width + "px",
        height: r.height + "px",
      });
      box.hidden = false;
      el.dataset.side =
        page === "Settings" || page === "Weather"
          ? r.left + r.width / 2 < innerWidth / 2
            ? "right"
            : "left"
          : index === 7
            ? "bottom"
            : "top";
      if (performance.now() < until) frame = requestAnimationFrame(measure);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(focus);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      cancelAnimationFrame(frame);
      box.hidden = true;
    };
  }, [target, page, index]);
  return (
    <dialog
      className="setupGuide"
      ref={ref}
      aria-label="Display setup"
      data-intro={intro}
      data-welcome={index === 0}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        finish();
      }}
    >
      <button
        type="button"
        hidden
        ref={ring}
        className="guideRing"
        aria-label={"Continue · " + title}
        onClick={() => visit(index + 1)}
      />
      <section className="guideCard" key={index}>
        <div className="guideCopy">
          <div className="guideEyebrow">
            <Icon />
            {intro
              ? "Display setup"
              : "Quick tour · " + (index - 1) + " / " + (tour.length - 2)}
          </div>
          <h2 aria-live="polite">{title}</h2>
          <p>{body}</p>
        </div>
        {index === 1 && <Location c={c} save={save} />}
        <div className="guideActions">
          {index > 0 && (
            <button aria-label="Previous step" onClick={() => visit(index - 1)}>
              <ArrowLeft />
            </button>
          )}
          {index < tour.length - 1 && (
            <button className="guideSkip" onClick={finish}>
              {intro ? "Skip setup" : "Skip tour"}
            </button>
          )}
          <button className="primary" onClick={() => visit(index + 1)}>
            {index === 0
              ? "Get started"
              : index === 1
                ? c.location
                  ? "Start tour"
                  : "Continue without location"
                : index === tour.length - 1
                  ? "Finish"
                  : "Next"}
            {index === tour.length - 1 ? <Check /> : <ArrowRight />}
          </button>
        </div>
      </section>
    </dialog>
  );
}
