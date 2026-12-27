export const plugins = {
  HA: {
    name: "Home Assistant",
    detail: "Lights, climate & fans",
    fields: ["HA_URL", "HA_TOKEN"],
  },
  HB: {
    name: "Homebridge",
    detail: "HomeKit accessories",
    fields: ["HB_URL", "HB_USER", "HB_PASSWORD"],
  },
  SB: {
    name: "SwitchBot",
    detail: "Air purifiers",
    fields: ["SB_TOKEN", "SB_SECRET"],
  },
  Protect: {
    name: "UniFi Protect",
    detail: "Automatic camera discovery",
    fields: ["PROTECT_URL", "PROTECT_TOKEN"],
  },
  Gateway: {
    name: "Manual gateway",
    detail: "Legacy go2rtc setup",
    fields: ["GO2RTC"],
  },
};
export type Plugin = keyof typeof plugins;
export const keys = Object.keys(plugins) as Plugin[];
export const secret = (key: string) => /TOKEN|PASSWORD|SECRET/.test(key);
export type Info = {
  configured: boolean;
  enabled: boolean;
  source: string;
  values: Record<string, string>;
};

export const labels: Record<string, string> = {
  PROTECT_URL: "Console name or address",
  PROTECT_TOKEN: "Protect API key",
  HA_URL: "Server URL",
  HB_URL: "Homebridge address",
  GO2RTC: "go2rtc URL",
  HA_TOKEN: "Long-lived access token",
  HB_USER: "Username",
  HB_PASSWORD: "Password",
  SB_TOKEN: "Token",
  SB_SECRET: "Secret key",
};
