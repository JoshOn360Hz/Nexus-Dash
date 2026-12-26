import type { Config } from "../../shared/contracts";

export type SettingsProps = { c: Config; set: (next: Config) => void };
export type Notify = (message: string) => void;
