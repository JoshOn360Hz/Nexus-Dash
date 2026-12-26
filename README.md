# Nexus

A five-screen touch display built with Vite, React, TypeScript, Tailwind, Lucide, TanStack Query, Fastify, Zod and Node SQLite. The display itself has no wordmark. The supported runtime is Node 24 with pnpm 11.

## Run on this PC

From the project directory run `pnpm install --frozen-lockfile` on first setup, then `pnpm dev`. Open http://localhost:5173 using that exact host. Vite provides Fast Refresh and proxies /api to the loopback server on port 4280. Restart this command after changing server code or .env. Keep the development server local. For a production build stop dev, run `pnpm build` and `pnpm start`, then open http://127.0.0.1:4280. Local mode without a password trusts users on this computer.

Use the dock, arrow keys or horizontal swipes. The dots open navigation. Hold the clock or tap the palette for Faces. Style changes the selected face, Widgets assigns shortcuts and Manage handles order, duplicates and deletion. Save commits the draft. Closing discards it. Use a distinct query string such as `?display=office` for each screen. Settings are shared by clients with that display ID. Presets apply across displays.

Home contains the light controls. Tap Colour to drag the wheel and apply your selection. Settings → Rooms groups and hides rooms or individual devices per display. Hiding a device does not disable its saved preset actions. Climate contains the AC dial and purifier controls. Connect SwitchBot in Plugins to add a compatible purifier.

Under Settings → Night mode, enable the schedule and set local start and end times. The initial range is 22:00–07:00. This takes precedence over the selected face during those hours. It does not interrupt Security or adjust the physical backlight. Timing controls idle return and rotation. Rotation skips Security. Press a time value to open the custom picker.

In Weather search for your city, select a result and save. Searches go to Open-Meteo, which also receives the chosen coordinates for forecasts. Manual entry requires a name and coordinates. Weather uses a 15-minute cache. The clock works without network access after a successful production load on HTTPS or loopback. The browser stores a local copy of your settings including photos. Use a trusted display and clear site data before retiring it.

## Raspberry Pi OS Desktop kiosk with npm

Use 64-bit Raspberry Pi OS Desktop with labwc, Node.js 18 or newer, npm and sudo access. Run as the desktop user, without sudo. For an unattended display, the optional `--autologin` flag enables automatic desktop login for the Pi account. Anyone with physical access can then use that account. Omit it to preserve the existing login policy.

From an existing checkout, run this in the project folder.

```sh
node install-pi.mjs --autologin
sudo reboot
```

For a fresh installation, download the standalone installer once it is published on main. If using a private repository, transfer the script separately and configure Git access on the Pi.

```sh
curl -fsSL https://raw.githubusercontent.com/JoshOn360Hz/Nexus-Dash/main/install-pi.mjs -o /tmp/install-nexus.mjs &&
node /tmp/install-nexus.mjs --autologin
```

Reboot after the installer reports success. It checks the script folder, current directory, ~/Nexus-Dash, ~/nexus-dash and ~/Documents/GitHub/Nexus-Dash for the matching Git origin. Use `--dir /absolute/path` to select a different checkout or destination. Existing clones are reused as-is, with no pull, reset or branch changes. A new clone goes into ~/Nexus-Dash by default. An unrelated destination is never replaced.

The installer installs missing Git, Chromium and curl packages, adds a user-local Node 24 runtime if needed, runs the npm production build, and installs the verified camera helper. Internet access is needed during setup. It enables systemd user lingering and a loopback-only Nexus service, then adds a Chromium launcher to ~/.config/labwc/autostart. The browser waits for the API and uses a dedicated Chromium profile with --password-store=basic to avoid desktop keyring prompts during automatic login. Do not save browser passwords in this profile because Chromium stores them unencrypted. Nexus plugin credentials remain encrypted separately. On a new Pi, configure plugins in Settings. Machine-local credentials and the database are excluded from Git.

- Check status with `systemctl --user status nexus.service`.
- View logs with `journalctl --user -u nexus.service -n 50`.
- Restart with `systemctl --user restart nexus.service`.
- After updating the checkout yourself, rerun `node install-pi.mjs` to rebuild and restart.
- To disable startup, run `systemctl --user disable --now nexus.service` and remove the Nexus kiosk.sh line from ~/.config/labwc/autostart. Restore login settings with raspi-config if needed.

## Raspberry Pi OS with Docker

Use a 64-bit Linux host with Docker Compose. On Home Assistant OS use another Linux host for this deployment. Copy .env.example to .env, restrict its permissions to the service owner and set DISPLAY_PASSWORD to a strong unique secret of at least 12 characters. Set ORIGIN to the exact browser origin including scheme and any nonstandard port, with no trailing slash. Run `docker compose up -d --build`. Check `docker compose ps` and `docker compose logs --tail 50`. The host port binds to loopback. On the same host use a trusted HTTPS reverse proxy with WebSocket support, for example this Caddy configuration.

```
nexus.home.arpa {
    tls internal
    reverse_proxy 127.0.0.1:4280
}
```

Configure LAN DNS and trust your own local CA on Windows. Restrict access to the LAN. Do not forward the dashboard or upstream admin ports to the internet. The password unlocks all shared devices and cameras for that client. Sessions expire after 30 days or server restart. The SQLite database lives in the settings volume. Stop the service before backing up /data/nexus.sqlite and its matching /data/nexus.sqlite.key. For an existing Docker deployment, stop the previous service and rename both files in the settings volume to these names before starting Nexus. Keep the previous image and matching volume backup for rollback. JSON exports cover one display only. Credentials and presets are excluded from those exports.

## Plugins

Open Settings → Plugins. Choose a service, enter its details and tap Test connection. Save & enable applies immediately across displays. Pause leaves the configuration saved. Reset removes the override and returns to server environment defaults, which can reactivate a plugin. The optional environment keys are listed below. Environment changes require a server restart.

Protect accepts unifi/ and Homebridge accepts homebridge.local (default HTTP port 8581). The server must be able to resolve these names to a private IPv4 address. Use a full URL for a custom protocol or port. Other plugins accept private IPv4 addresses with scheme and port. Container localhost is the container itself. Use environment variables for existing DNS names. Enter fresh credentials when changing a server or account. Tests contact the selected service. A gateway test checks eight stream names without starting playback. A successful test does not verify media decoding.

Anyone with access to the unlocked dashboard can administer plugins. Only use it on a trusted network over HTTPS or on this computer via loopback. The server encrypts saved plugin values with AES-256-GCM. Preserve the .sqlite.key file alongside the SQLite database during migration. Protect both files and keep the key separate from database backups. A user with access to both can decrypt saved values. Display JSON exports omit all plugin credentials.

- Prefer Home Assistant. Specify HA_URL and HA_TOKEN for a dedicated account. The REST adapter reads light, climate, fan and selected temperature or air-quality sensors every 10 seconds. Supported attributes determine controls. Use EXCLUDE to hide unrelated entities. Avoid enabling a second bridge for devices already available here.
- For Homebridge set HB_URL to the UI base URL, HB_USER and HB_PASSWORD. Verify the installed UI's /api/accessories response, writable characteristics and child bridge visibility before sending actions. Polling runs every 12 seconds. HomeKit mode values may appear as numeric codes. No re-pairing is required.
- Set SB_TOKEN and SB_SECRET for SwitchBot PM2.5 air purifiers or table models. The direct cloud adapter polls every three minutes and reads back after commands. Use Home Assistant for other models. Respect the account quota.
- Read /api/devices in the signed-in browser for IDs. Example room mapping is `ROOMS='{"HA-light.desk":"Office"}'`. EXCLUDE takes comma-separated IDs. Use the plus buttons in Home to define presets. Unconfirmed means the readback did not yet match the command. Verify the actual state before repeating it.
### UniFi Protect

1. Open Security → Connect Protect or Settings → Plugins → UniFi Protect. Enter unifi/ or the LAN IP of the UniFi console running Protect, optionally including an HTTPS port. Use the console address, not a camera or Site Manager URL.
2. Enter a local API key with permission to view the desired cameras and access streams. Choose Discover cameras. For a self-signed certificate compare the displayed SHA-256 fingerprint with the certificate seen on the trusted console, then trust it and repeat discovery. No API key is sent before the console certificate check. A certificate replacement requires review.
3. Select Save & enable, close Settings and open Security. Discovery refreshes every minute. You can page through cameras four at a time. Focus selects the high-quality stream and overview selects low. Audio starts muted.

Discovery reads the local Protect integration API. First viewing can enable the corresponding RTSPS quality on Protect if missing. Pausing or resetting the plugin does not delete those streams. If you want read-only access, pre-enable the desired qualities and use a read-only key. Snapshot fallback shows time-stamped still images while retrying video. Prefer H.264. H.265 and audio depend on browser and OS codec support. No recordings are stored.

The server automatically runs a private, authenticated loopback instance of go2rtc v1.11.0 on demand. Windows x64 and Linux x64/arm64 builds are checksum verified. Docker bundles the helper at build time. For an offline installation run `node install-media.mjs` once while connected on the target machine. Camera stream URLs stay on the server. The API uses pinned HTTPS. The separate RTSPS media connection uses go2rtc rtspx to support self-signed video certificates without verifying them, so use only on a trusted private network. Permit the server to reach the console on HTTPS and RTSPS (normally 443 and 7441). There is no manual gateway setup or inbound media port required.

Existing GO2RTC configurations remain available as the legacy manual gateway when Protect is disabled. The direct plugin takes priority.

## Windows and verification

Open the trusted site in Edge, place the window on the touchscreen and press the fullscreen control. For kiosk startup use Task Scheduler at sign-in with msedge.exe and arguments `--kiosk https://nexus.home.arpa --edge-kiosk-type=fullscreen`. Check monitor placement and session retention on the actual PC. Kiosk mode can clear cookies. For persistent login use a normal dedicated browser profile. Verify USB touch mapping in Windows Tablet PC Settings. Do not change primary display or sleep policy just for this app.

Run `pnpm test` for schema, schedule, fixture API and authentication tests. After building, run `node tests/production-check.mjs` with Chrome installed for headless layout, editor, persistence and offline checks. Add --weather to test a live London search and forecast in a temporary database. `node tests/browser.mjs` targets the running Vite server and uses display ID smoke.

Before relying on it check the actual Pi reboot, Edge touch coordinates, provider permissions, external device changes, four simultaneous camera streams, focus switching, release on navigation, latency and Pi CPU and memory. The included tests do not certify physical device compatibility or performance.




## Code layout

- `src/main.tsx` starts React. `src/App.tsx` coordinates the active display, navigation and dialogs.
- `src/ambient`, `src/lights`, `src/climate`, `src/weather` and `src/security` own their screens and feature-specific components.
- `src/settings/Editor.tsx` owns the draft configuration. Each settings section edits that draft. Plugin credentials are handled separately by the plugin API.
- `src/components` holds controls shared by screens. `src/lib` holds the HTTP client, connection lifecycle, gestures, time and device visibility. Keep shared code independent of screens.
- `src/styles/index.css` defines the stylesheet order. Put feature rules in the corresponding stylesheet and use the existing theme variables for colours.
- `shared` holds the configuration schemas, device contracts, weather types and plugin metadata. Use type-only imports for types and explicit .ts extensions for runtime imports executed by Node.
- `server.ts` starts Fastify and connects the server modules. `server/devices.ts` manages polling and writes. `server/reconcile.ts` handles delayed confirmations. Individual integrations live under `server/providers`. Protect playback, credential storage, access controls and weather have separate modules.

### Making changes

1. Run `pnpm check` for TypeScript, unit and integration tests, and formatting. Run `pnpm build` before checking the production browser bundle.
2. Run `pnpm test:browser` with Chrome installed. The test starts an isolated server with an in-memory database.
3. For camera changes, run `pnpm test:protect` on Windows with Chrome and PowerShell 7. It uses local camera fixtures.
4. With the configured development server running, `pnpm test:edge` checks the Edge layout and accent behaviour at 100% and 125% scaling. It expects configured lights and climate devices. `node tests/colour-check.mjs` uses the palette-test display and intercepts device writes.

When adding a device adapter, implement the Adapter contract in `server/providers/common.ts`, register it in `server/providers.ts` and update the plugin metadata and settings fields. Add a fixture test covering discovery, capabilities and the outbound command. Keep credentials and provider requests on the server.
