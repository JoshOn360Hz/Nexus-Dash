import { PhoneSetup } from "./PhoneSetup";
import {
  Check,
  QrCode,
  ChevronRight,
  LoaderCircle,
  PlugZap,
  RotateCcw,
  TriangleAlert,
  Unplug,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  labels,
  keys,
  plugins,
  secret,
  type Info,
  type Plugin,
} from "../../shared/plugins";
import { api } from "../lib/api";
import { marks } from "./pluginIcons";

const hints = {
  Protect:
    "Use a local Protect API key. Discovery is read-only. Viewing a camera enables its RTSPS stream if needed.",
  HA: "Use a long-lived access token from your Home Assistant profile.",
  HB: "Use your Homebridge UI login. Include the port if it differs from 8581.",
  SB: "Use the token and secret from SwitchBot Developer Options. Supports PM2.5 purifier models.",
  Gateway:
    "Configure cam0 through cam3 and their _low streams in go2rtc. Keep camera passwords on the gateway.",
};
export function Plugins({
  id,
  choose,
  health,
}: {
  id?: Plugin;
  choose: (key: Plugin) => void;
  health: Record<string, string>;
}) {
  const [phone, showPhone] = useState(false);
  const [pin, setPin] = useState("");
  const [all, set] = useState<Record<Plugin, Info>>(),
    [fields, edit] = useState<Record<string, string>>({}),
    [busy, wait] = useState(""),
    [note, report] = useState<{ message?: string; error?: string }>({}),
    [confirm, ask] = useState(false);
  const resultPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    resultPanel.current?.scrollIntoView({ block: "nearest" });
  }, [pin, confirm, note, busy]);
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
  function status(k: Plugin, info: Info) {
    const text = info.enabled
      ? health[k] || "Connecting"
      : info.configured
        ? "Paused"
        : "Set up";
    return (
      <span className="pluginState" data-state={info.enabled ? text : "idle"}>
        {text}
      </span>
    );
  }
  if (!id)
    return (
      <div className="pluginGrid">
        {keys
          .filter((k) => k !== "Gateway" || all.Gateway.configured)
          .map((k) => {
            const Icon = marks[k];
            return (
              <button
                key={k}
                className={"pluginTile " + k}
                onClick={() => choose(k)}
              >
                <span className={"mark " + k}>
                  <Icon />
                </span>
                {status(k, all[k])}
                <strong>{plugins[k].name}</strong>
                <small>{plugins[k].detail}</small>
                <ChevronRight />
              </button>
            );
          })}
      </div>
    );
  let Icon = marks[id],
    info = all[id],
    plugin = plugins[id];
  return (
    <div className="pluginDetail">
      {phone && (
        <PhoneSetup
          id={id}
          close={() => showPhone(false)}
          receive={(values) => {
            setPin("");
            edit({ ...fields, ...values, PIN: "" });
            report({
              message:
                "Received from phone. Review the details before enabling.",
            });
            showPhone(false);
          }}
        />
      )}
      <section className="pluginSummary">
        <div>
          <span className={"mark " + id}>
            <Icon />
          </span>
          {status(id, info)}
        </div>
        <h2>{plugin.name}</h2>
        <p>{hints[id]}</p>
        <button
          className="phoneLaunch"
          disabled={!!busy}
          onClick={() => showPhone(true)}
        >
          <QrCode />
          Use phone
        </button>
      </section>
      <div className="connectionFields">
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
      <div className="connectionActions">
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
      {(pin || confirm || busy || note.error || note.message) && (
        <div ref={resultPanel} className="pluginResult">
          {pin && (
            <div className="certCheck">
              <strong>Verify the console certificate</strong>
              <small>
                Match this SHA-256 fingerprint to the certificate on your
                trusted console first.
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
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
