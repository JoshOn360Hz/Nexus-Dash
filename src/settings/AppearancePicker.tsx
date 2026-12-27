import { useDialogExit } from "../lib/useDialogExit";
import { useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, Image, Palette, X } from "lucide-react";
import { backgrounds, themes, type Face } from "../../shared/contracts";
import { backdrop, theme } from "../ambient/theme";
import { FaceView } from "../ambient/FaceView";
import type { WidgetProps } from "../ambient/Widget";
import { useSectionRail } from "./useSectionRail";

type Props = Omit<WidgetProps, "go"> & {
  update: (patch: Partial<Face>) => void;
};
type Panel = "Theme" | "Wallpaper";
export function AppearancePicker(props: Props) {
  const [panel, show] = useState<Panel>();
  return (
    <>
      {(["Theme", "Wallpaper"] as const).map((name) => {
        const value = name === "Theme" ? props.f.theme : props.f.background;
        return (
          <button
            key={name}
            className="setting appearanceRow"
            aria-label={name + " · " + value}
            aria-haspopup="dialog"
            onClick={() => show(name)}
          >
            {name}
            <span className="choice">
              {name === "Theme" ? <Palette /> : <Image />}
              {value}
              <ChevronDown />
            </span>
          </button>
        );
      })}
      {panel && (
        <Gallery {...props} panel={panel} close={() => show(undefined)} />
      )}
    </>
  );
}
function Gallery({
  f,
  s,
  w,
  online,
  update,
  panel,
  close,
}: Props & { panel: Panel; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const exit = useDialogExit(dialog, close);
  const { rail, indicator } = useSectionRail(false);
  const options =
    panel === "Theme"
      ? themes.map((theme) => ({ name: theme, face: { ...f, theme } }))
      : backgrounds.map((background) => ({
          name: background,
          face: { ...f, background },
        }));
  const selected = panel === "Theme" ? f.theme : f.background;
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const card = el.querySelector<HTMLButtonElement>("[aria-pressed=true]")!;
    card.focus({ preventScroll: true });
    card.scrollIntoView({
      inline: "start",
      block: "nearest",
      behavior: "instant",
    });
    return () => el.close();
  }, []);
  return (
    <dialog
      className="appearanceGallery"
      ref={dialog}
      aria-label={panel}
      onCancel={exit.onCancel}
    >
      <div className="galleryHead">
        <h2>{panel}</h2>
        <button aria-label="Dismiss" onClick={exit.dismiss}>
          <X />
        </button>
      </div>
      <div className="galleryRail" ref={rail}>
        {options.map(({ face, name }) => (
          <div key={name} className="galleryCard">
            <div
              className={"preview " + theme(face, new Date().getHours())}
              inert
              style={{ backgroundImage: backdrop(face) }}
            >
              {name === "Photo" && !face.photo ? (
                <span className="photoHint">
                  <Image />
                  Choose a photo
                </span>
              ) : (
                <FaceView
                  f={{ ...face, slots: [] }}
                  {...{ s, w, online }}
                  go={() => {}}
                />
              )}
            </div>
            <button
              aria-label={name}
              aria-pressed={name === selected}
              onClick={() => {
                update({ theme: face.theme, background: face.background });
                close();
              }}
            >
              <span>{name}</span>
              {name === selected && <Check />}
            </button>
          </div>
        ))}
      </div>
      <div className="sectionTrack" ref={indicator} aria-hidden="true">
        <span />
      </div>
    </dialog>
  );
}
