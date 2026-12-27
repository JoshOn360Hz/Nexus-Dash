import { z } from "zod";
export const templates = [
  "Studio",
  "Minimal",
  "Modular",
  "Analog",
  "Photo",
  "Night",
] as const;
export const widgets = [
  "Weather",
  "Next hour",
  "Room temperature",
  "Climate",
  "Air quality",
  "Purifier",
  "Lights",
  "Security",
  "Date",
  "Sunrise & sunset",
  "None",
] as const;
export const themes = ["Dark", "Light", "Adaptive", "OLED"] as const;
export const backgrounds = [
  "Alpine",
  "Dunes",
  "Aurora",
  "Tide",
  "Eclipse",
  "Silk",
  "Solid",
  "Photo",
] as const;
const face = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(40),
  template: z.enum(templates),
  theme: z.enum(themes),
  accent: z.string().regex(/^#[a-f0-9]{6}$/i),
  background: z.enum(backgrounds),
  photo: z
    .string()
    .regex(/^data:image\/(jpeg|webp|png);base64,[a-zA-Z0-9+/=]+$/)
    .max(2800000)
    .optional(),
  position: z.enum(["Left", "Center", "Right"]),
  date: z.boolean(),
  seconds: z.boolean(),
  h12: z.boolean(),
  slots: z.array(z.enum(widgets)).length(4),
});
export type Face = z.infer<typeof face>;
export function newFace(template: Face["template"] = "Studio"): Face {
  return {
    template,
    id: uid(),
    name: template,
    theme: "Dark",
    accent: "#ffc599",
    background: ["Studio", "Photo"].includes(template) ? "Alpine" : "Solid",
    position: template === "Minimal" ? "Center" : "Left",
    date: true,
    seconds: false,
    h12: false,
    slots: ["Weather", "Lights", "Security", "Climate"],
  };
}
export const defaultTabs = ["Home", "Lights", "Climate", "Security"] as const;
export type Tab = (typeof defaultTabs)[number];
export const cursorModes = ["Auto", "Always hidden", "Always visible"] as const;
export const config = z
  .object({
    cursor: z.enum(cursorModes).default("Auto"),
    needsSetup: z.boolean().default(false),
    tabOrder: z
      .array(z.enum(defaultTabs))
      .length(defaultTabs.length)
      .refine((v) => new Set(v).size === defaultTabs.length)
      .default([...defaultTabs]),
    rooms: z.record(z.string(), z.string().trim().max(50)).default({}),
    colours: z
      .array(z.string().regex(/^#[A-Fa-f0-9]{6}$/))
      .max(12)
      .default([]),
    hiddenRooms: z.array(z.string()).default([]),
    hiddenDevices: z.array(z.string()).default([]),
    faces: z.array(face).min(1).max(20),
    active: z.uuid(),
    night: z
      .object({
        enabled: z.boolean(),
        start: z.iso.time({ precision: -1 }),
        end: z.iso.time({ precision: -1 }),
      })
      .default({ enabled: false, start: "22:00", end: "07:00" }),
    doorbell: z
      .object({
        popup: z.boolean(),
        chime: z.boolean(),
        duration: z.number().int().min(10).max(120),
      })
      .default({ popup: true, chime: true, duration: 30 }),
    idle: z.number().int().min(0).max(3600),
    rotate: z.number().int().min(0).max(3600),
    schedule: z
      .array(z.object({ time: z.iso.time({ precision: -1 }), id: z.uuid() }))
      .max(24),
    location: z.string().max(80),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    fahrenheit: z.boolean(),
  })
  .refine(
    (c) =>
      new Set(c.faces.map((f) => f.id)).size === c.faces.length &&
      [c.active, ...c.schedule.map((s) => s.id)].every((id) =>
        c.faces.some((f) => f.id === id),
      ),
  );
export type Config = z.infer<typeof config>;
export function defaults(): Config {
  let faces = templates.map(newFace);
  return {
    cursor: "Auto",
    needsSetup: false,
    tabOrder: [...defaultTabs],
    rooms: {},
    colours: [],
    hiddenRooms: [],
    hiddenDevices: [],
    faces,
    active: faces[0].id,
    night: { enabled: false, start: "22:00", end: "07:00" },
    doorbell: { popup: true, chime: true, duration: 30 },
    idle: 60,
    rotate: 0,
    schedule: [],
    location: "",
    lat: 0,
    lon: 0,
    fahrenheit: false,
  };
}
export type Value = string | number | boolean;
export type Device = {
  syncing?: boolean;
  missed?: boolean;
  id: string;
  name: string;
  provider: string;
  room: string;
  kind: string;
  state: Record<string, Value>;
  capabilities: Record<string, Value[]>;
  available: boolean;
  updatedAt: number;
};
export const action = z.object({
  id: z.string().max(200),
  key: z.string().max(80),
  value: z.union([z.boolean(), z.number(), z.string().max(80)]),
});
export type Action = z.infer<typeof action>;
export const cameras = ["Camera 1", "Camera 2", "Camera 3", "Camera 4"];
export type Camera = { id: string; name: string; online: boolean };
export type Snapshot = {
  pending?: Action[];
  missed?: Action[];
  cameras?: Camera[];
  doorbells?: Camera[];
  bellReady?: boolean;
  ring?: { id: string; at: number };
  devices: Device[];
  health: Record<string, string>;
};
export function accepts(d: Device | undefined, a: Action) {
  let range = d?.capabilities[a.key];
  return (
    !!d?.available &&
    Array.isArray(range) &&
    (typeof range[0] === "number" && typeof a.value === "number"
      ? Number.isInteger(a.value) &&
        a.value >= range[0] &&
        a.value <= Number(range[1])
      : range.includes(a.value))
  );
}

export function uid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (k) =>
    (
      (crypto.getRandomValues(new Uint8Array(1))[0] & (k === "x" ? 15 : 3)) |
      (k === "x" ? 0 : 8)
    ).toString(16),
  );
}

export function afterDark(
  { enabled, start, end }: Config["night"],
  now: string,
) {
  return (
    enabled &&
    (start > end ? now >= start || now < end : now >= start && now < end)
  );
}
