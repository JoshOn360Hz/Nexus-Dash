import {
  ArrowLeft,
  Check,
  ChevronRight,
  LoaderCircle,
  PlugZap,
  RotateCcw,
  ShieldCheck,
  TriangleAlert,
  Unplug,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  keys,
  plugins,
  secret,
  type Info,
  type Plugin,
} from "../../shared/plugins";
import { api } from "../lib/api";
import { marks } from "./pluginIcons";

const labels: Record<string, string> = {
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
const hints = {
  Protect:
    "Enter unifi/ or your console IP and a local Protect API key. Discovery only reads camera details. Viewing a camera enables missing RTSPS streams automatically.",
  HA: "Use a long-lived access token from your Home Assistant profile.",
  HB: "Enter homebridge.local and your Homebridge UI login. For a different port, include it after the name.",
  SB: "Use the token and secret from SwitchBot Developer Options. Supports PM2.5 purifier models.",
  Gateway:
    "Configure cam0 through cam3 and their _low streams in go2rtc. Keep camera passwords on the gateway.",
};
export function Plugins({
  initial,
  health,
}: {
  initial?: Plugin;
  health: Record<string, string>;
}) {
  const [pin, setPin] = useState("");
  const [id, select] = useState(initial),
    [all, set] = useState<Record<Plugin, Info>>(),
    [fields, edit] = useState<Record<string, string>>({}),
    [busy, wait] = useState(""),
    [note, report] = useState<{ message?: string; error?: string }>({}),
    [confirm, ask] = useState(false);
  async function refresh() {
    try {
      set(await api("plugins"));
    } catch {
      report({ error: "Cannot load plugins. Check the server connection." });
    }
  }
  useEffect(() => {
    void refresh();
  }, []);
  function choose(next?: Plugin) {
    setPin("");
    select(next);
    edit({});
    report({});
    ask(false);
  }
  async function run(op: string) {
    if (busy) return;
    wait(op);
    report({});
    ask(false);
    try {
      const result = await api("plugins", { id, op, fields });
      setPin(result.pin || "");
      report(result);
      if (!result.error && op !== "test") {
        edit({});
        await refresh();
      }
    } catch {
      report({
        error: "Could not update this plugin. Check your connection and retry.",
      });
    } finally {
      wait("");
    }
  }
  if (!all)
    return (
      <div className="stack">
        {note.error || "Loading plugins…"}
        {note.error && <button onClick={refresh}>Retry</button>}
      </div>
    );
  if (!id)
    return (
      <div className="stack">
        <div>
          <h2>Plugins</h2>
          <p>Manage connections for every display on this server.</p>
        </div>
        <div className="catalog">
          {keys
            .filter((k) => k !== "Gateway" || all.Gateway.configured)
            .map((k) => {
              const Icon = marks[k],
                x = all[k];
              return (
                <button key={k} onClick={() => choose(k)}>
                  <span className={"mark " + k}>
                    <Icon />
                  </span>
                  <div>
                    <strong>{plugins[k].name}</strong>
                    <small>{plugins[k].detail}</small>
                    <em>
                      {x.enabled
                        ? health[k] || "Connecting"
                        : x.configured
                          ? "Paused"
                          : "Set up"}
                    </em>
                  </div>
                  <ChevronRight />
                </button>
              );
            })}
        </div>
      </div>
    );
  let Icon = marks[id],
    info = all[id],
    plugin = plugins[id];
  return (
    <div className="pluginForm">
      <div className="row">
        <button
          aria-label="All plugins"
          disabled={!!busy}
          onClick={() => choose()}
        >
          <ArrowLeft />
        </button>
        <span className={"mark " + id}>
          <Icon />
        </span>
        <h2>{plugin.name}</h2>
        <small className="ml-auto">
          {info.enabled
            ? health[id]
            : info.configured
              ? "Paused"
              : "Not configured"}
        </small>
      </div>
      <p>{hints[id]}</p>
      <div className="pluginFields">
        {plugin.fields.map((k) => (
          <label key={k}>
            {labels[k]}
            <input
              autoComplete="off"
              disabled={!!busy}
              type={secret(k) ? "password" : "text"}
              spellCheck={false}
              placeholder={
                secret(k)
                  ? info.configured
                    ? "Saved · leave blank to keep"
                    : "Enter " + labels[k].toLowerCase()
                  : k === "PROTECT_URL"
                    ? "unifi/"
                    : k === "HB_URL"
                      ? "homebridge.local"
                      : k === "HB_USER"
                        ? "Username"
                        : "http://192.168.1.20:" +
                          {
                            HA: 8123,
                            HB: 8581,
                            Protect: 443,
                            Gateway: 1984,
                            SB: 0,
                          }[id]
              }
              value={fields[k] ?? info.values[k] ?? ""}
              onChange={(e) => {
                setPin("");
                report({});
                edit({ ...fields, PIN: "", [k]: e.target.value });
              }}
            />
          </label>
        ))}
      </div>
      <div className="row">
        <button disabled={!!busy} onClick={() => run("test")}>
          <PlugZap />
          {id === "Protect" ? "Discover cameras" : "Test connection"}
        </button>
        <button
          disabled={!!busy}
          className="primary"
          onClick={() => run("save")}
        >
          <Check />
          Save & enable
        </button>
        {info.enabled && (
          <button disabled={!!busy} onClick={() => run("disable")}>
            <Unplug />
            Pause
          </button>
        )}
        {info.source === "Display" && (
          <button disabled={!!busy} onClick={() => ask(!confirm)}>
            <RotateCcw />
            Reset
          </button>
        )}
      </div>
      {pin && (
        <div className="certCheck">
          <strong>Verify the console certificate</strong>
          <small>
            Match this SHA-256 fingerprint to the certificate on your trusted
            console first.
          </small>
          <code>{pin}</code>
          <button
            onClick={() => {
              edit({ ...fields, PIN: pin });
              setPin("");
              report({
                message:
                  "Certificate selected. Discover cameras or save to connect.",
              });
            }}
          >
            Trust this certificate
          </button>
        </div>
      )}
      {confirm && (
        <div className="row">
          Remove saved settings and restore server defaults?
          <button onClick={() => run("reset")}>Confirm reset</button>
          <button onClick={() => ask(false)}>Cancel</button>
        </div>
      )}
      <div className="feedback" role="status">
        {busy ? (
          <>
            <LoaderCircle />
            Contacting server…
          </>
        ) : note.error ? (
          <>
            <TriangleAlert />
            {note.error}
          </>
        ) : note.message ? (
          <>
            <Check />
            {note.message}
          </>
        ) : (
          <>
            <ShieldCheck />
            Credentials are encrypted on the server. Changes apply immediately.
          </>
        )}
      </div>
    </div>
  );
}
