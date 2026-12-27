import { useDialogExit } from "../lib/useDialogExit";
import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  Volume2,
  VolumeX,
  X,
  Maximize,
  Minimize,
} from "lucide-react";
import type { Camera, Config, Snapshot } from "../../shared/contracts";
import { DoorbellVideo } from "./DoorbellVideo";
import "./doorbell.css";

let audio: AudioContext | undefined;
function unlock() {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") void audio.resume().catch(() => {});
}
export function chime() {
  unlock();
  if (!audio) return;
  const t = audio.currentTime;
  for (const [hz, delay] of [
    [830, 0],
    [625, 0.26],
  ]) {
    const tone = audio.createOscillator(),
      gain = audio.createGain();
    tone.frequency.value = hz;
    gain.gain.setValueAtTime(0, t + delay);
    gain.gain.linearRampToValueAtTime(0.14, t + delay + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + delay + 0.95);
    tone.connect(gain).connect(audio.destination);
    tone.start(t + delay);
    tone.stop(t + delay + 1);
  }
}

export function useDoorbell(
  s: Snapshot,
  settings: Config["doorbell"],
  enabled: boolean,
) {
  const [alert, setAlert] = useState<Snapshot["ring"]>();
  useEffect(() => {
    if (!enabled || !settings.chime) return;
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, [enabled, settings.chime]);
  useEffect(() => {
    if (!enabled) {
      setAlert(undefined);
      return;
    }
    if (!s.ring) return;
    if (settings.chime) chime();
    if (settings.popup) setAlert(s.ring);
  }, [s.ring, enabled]);
  useEffect(() => {
    if (!alert) return;
    const timer = setTimeout(
      () => setAlert(undefined),
      settings.duration * 1000,
    );
    return () => clearTimeout(timer);
  }, [alert, settings.duration]);
  const camera =
    enabled && alert ? s.doorbells?.find((c) => c.id === alert.id) : undefined;
  return { camera, dismiss: () => setAlert(undefined) };
}

export function DoorbellPopup({
  camera,
  dismiss,
}: {
  camera: Camera;
  dismiss: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const exit = useDialogExit(ref, dismiss);
  const [mute, setMute] = useState(true),
    [large, expand] = useState(false);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={"bellPopup" + (large ? " expanded" : "")}
      onCancel={exit.onCancel}
      aria-label="Doorbell"
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
    >
      <div className="bellBar">
        <BellRing />
        <div>
          <small>Someone’s at the door</small>
          <h2>{camera.name}</h2>
        </div>
        <button
          aria-label={mute ? "Unmute" : "Mute"}
          onClick={() => setMute(!mute)}
        >
          {mute ? <VolumeX /> : <Volume2 />}
        </button>
        <button
          aria-label={large ? "Restore" : "Expand"}
          onClick={() => expand(!large)}
        >
          {large ? <Minimize /> : <Maximize />}
        </button>
        <button
          className="primary"
          aria-label="Dismiss doorbell"
          onClick={exit.dismiss}
        >
          <X />
        </button>
      </div>
      <DoorbellVideo id={camera.id} muted={mute} />
    </dialog>
  );
}
