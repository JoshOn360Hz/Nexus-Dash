<p align="center">
  <img src="screenshots/logo.png" width="96" height="96" alt="">
</p>

<h1 align="center">Nexus</h1>

Nexus is a touchscreen smart home dashboard for Raspberry Pi, designed for the Corsair XENEON EDGE’s 2560 × 720 display. It opens full screen in Chromium when the Pi starts.

![Nexus Home with a mountain sunset, clock, weather, lights and camera widgets](screenshots/sc2.png)

<details>
<summary><strong>Explore the dashboard</strong> · Weather, lights, colour picker, climate and settings</summary>

### Weather

![Local conditions, hourly temperatures and a seven-day forecast](screenshots/sc1.png)

### Lights

![Individual brightness sliders and power controls for six lights](screenshots/sc3.png)

### Colour picker

![Colour wheel, hex input, presets and saved colours](screenshots/sc4.png)

### Climate

![Air conditioner temperature dial, fan speeds and air purifier readings](screenshots/sc5.png)

### Settings

![Swipeable settings cards for clock faces, navigation, night mode, weather and display](screenshots/sc6.png)

</details>

## Install on a Raspberry Pi

Use **64-bit Raspberry Pi OS Desktop with labwc**, Node.js 18 or newer, npm and an internet connection. Sign in locally or over SSH as the user who will run the desktop. Run the installer without `sudo`.

### 1. Check Node.js and npm

If the Pi runs Homebridge, use its bundled Node.js by running this first in each new terminal session.

```sh
export PATH="/opt/homebridge/bin:$PATH"
```

```sh
node -v
npm -v
```

If either command is missing, run `sudo apt update && sudo apt install -y nodejs npm`.

### 2. Run the installer

```sh
curl -fsSL https://raw.githubusercontent.com/JoshOn360Hz/Nexus-Dash/main/install-pi.mjs -o ~/install-pi.mjs &&
node ~/install-pi.mjs --autologin
```

The installer reuses an existing Nexus checkout or clones the project into `~/Nexus-Dash`. It installs dependencies with npm, builds the dashboard and sets up the background service and Chromium kiosk.

> `--autologin` lets the Pi open Nexus without a login prompt. Anyone with physical access can use that desktop account. Omit the flag to keep your existing login settings. Avoid saving browser passwords in the dedicated kiosk profile, which uses unencrypted password storage.

Once the installer reports success, reboot the Pi.

```sh
sudo reboot
```

## Set up your dashboard

Swipe right from **Home** to open Weather. Swipe left to return. Swipe left from Home to move through **Lights**, **Climate** and **Security**.

Swipe down from the top edge or tap the sliders icon to open **Settings**. Save your changes or swipe up on the handle to return.

1. **Plugins** — Choose Homebridge, Home Assistant or SwitchBot, enter your connection details, tap **Test connection**, then **Save & enable**.
2. **Cameras** — Under **Plugins → UniFi Protect**, enter your console address (for example, `unifi/`) and local Protect API key. Tap **Discover cameras**, verify the certificate fingerprint if prompted, then **Save & enable**.
3. **Rooms** — Group your devices and hide any rooms or lights you don’t want on the display.
4. **Faces, Weather and Night mode** — Choose your clock, widgets and accent colour, set your location and configure the night schedule. Tap **Save**.

### Ring doorbell

Connect Homebridge under **Settings → Plugins**. If your Ring doorbell supports live view in Homebridge Accessories, Nexus automatically adds it to Security. **Settings → Doorbell** shows the event connection and lets you adjust popups, the local chime and dismissal time. Tap **Test chime** to check audio on the display. A browser may require a tap before playing sound. Live video requires the browser to reach the Homebridge WebRTC endpoint on your network.

### Optional laptop setup

To configure Nexus from your laptop, run this on the laptop, replacing `pi@homebridge.local` with your Pi’s SSH username and hostname.

```sh
ssh -N -L 4280:127.0.0.1:4280 pi@homebridge.local
```

Leave the terminal open and visit [http://127.0.0.1:4280](http://127.0.0.1:4280). Changes you save there apply to the Pi’s dashboard. Press `Ctrl+C` in the terminal when finished.

## Update Nexus

The Pi checks GitHub’s `main` branch after startup and every six hours. Open **Settings → Updates** to check immediately, review the latest commits and confirm installation. Keep the Pi powered on until the dashboard reloads. Your original checkout holds the database, encryption key and environment file. The updater builds separately and switches back if startup fails.

For a manual update over SSH, run `systemctl --user start nexus-update@latest.service`. For a check only, use `systemctl --user start nexus-update@check.service`. The Pi user needs non-interactive Git access to the repository.

For a Pi installed before OTA support, run the following once after pushing this version.

```sh
cd ~/Nexus-Dash
export PATH="/opt/homebridge/bin:$PATH"
git pull --ff-only && node install-pi.mjs
```

## Enter plugin details from a phone

On the Pi, open **Settings → Plugins**, select a plugin and tap **Use phone**. Scan the code from the same local network. The temporary HTTPS form accepts one submission and expires after three minutes. If a certificate warning appears, compare the SHA-256 fingerprint with the display before entering credentials. If you cannot verify it, use the display instead.

Tap **Send to display**, review the fields on the Pi, then **Save & enable**. Blank fields keep their previous values. Closing the QR panel cancels the session. The main dashboard stays on localhost.

## First use

New displays start with a welcome screen, optional weather setup and a short tour. Tap a highlighted control or **Next** to continue. Existing displays can start the guide from **Settings → Navigation → Replay tour**.

In **Navigation**, drag the tab tiles or tap their arrows to rearrange them. The order saves automatically. Swipe right from the first tab to open Weather.
