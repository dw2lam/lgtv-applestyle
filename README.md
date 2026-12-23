# lgtv-applestyle

Turn a rooted LG webOS TV into a calm, **Apple‑TV‑style home**: a full‑screen photo
wallpaper with the clock and weather, and the TV's apps and inputs one button away.
Plus a one‑command declutter that strips LG's ads, telemetry, junk apps and screensaver,
and installs an ad‑free YouTube.

No wallpapers are bundled — you point the launcher at **any** source you like
(see [Wallpapers](#wallpapers)). The repo ships a handful of open sample photos so it
looks right the moment it's installed.

> Works on the LG TVs that [can be rooted](https://cani.rootmy.tv) — tested on webOS 10.3.1
> and 11.2.0. Everything here is reversible.

---

## Features

**The launcher ("Aerial")**
- **Wallpaper first.** A single photo fills the screen with the clock and weather over it — nothing else.
- **Apple‑TV reveal.** Press **Home / Up** for your apps, **Down** for the HDMI inputs, **Left / Right** to change the photo. The wallpaper slides up out of the way and back.
- **Pluggable wallpapers.** Fetch an open gallery, drop in your own folder, or point it at any URL — one command, no code (see [Wallpapers](#wallpapers)).
- **Always On.** Replaces LG's screensaver and automatic power‑off: when nobody's using the TV it just shows the wallpaper. (Toggle in Settings.)
- **Starts on the wallpaper at power‑on**, not LG's home.
- **Dim at night** (9pm–7am, after 5 min idle), **shuffle**, **burn‑in shift**, **keep this photo**, 12/24‑hour clock, °C/°F, show/hide clock & weather — all in an on‑screen Settings panel.
- Weather with an hourly + multi‑day forecast. Lightweight: never holds more than two photos in memory.

**The setup kit**
- **Declutter** via [Glasshouse](https://github.com/rorygallagher2024/glasshouse): uninstalls LG games / promo / ad‑channel apps, turns off LG ads + telemetry + every tracking consent (apps keep working), and auto‑removes future LG‑pushed promo apps.
- **Kills the LG screensaver** natively (`general/screenSaverEnabled=off`) and **stops app auto‑updates** (`appUpdateMode=manual`).
- **Ad‑free YouTube** — installs [YouTube AdFree](https://github.com/webosbrew/youtube-webos) (ad‑block + SponsorBlock built in).
- One orchestrator (`setup/setup.sh`) runs the whole thing against an already‑rooted TV.

---

## How it works

An LG TV, once [rooted](https://github.com/slatinsky/manifestbro) and running the
[Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel), can run
[Glasshouse](https://github.com/rorygallagher2024/glasshouse) — a small on‑TV service
(port 8080) that can replace the Home screen with your own web app and drive a debloat API.
This repo is that web app (the launcher) plus the scripts that drive the API.

```
launcher/   the Aerial home screen (web app served by Glasshouse as the "own" home)
setup/      declutter + screensaver + YouTube AdFree, and setup.sh that runs them
tools/      wallpapers.sh — set the gallery from any source
```

---

## Quick start

**1. Root the TV (one time).** Check your model at <https://cani.rootmy.tv>, then root with
[manifestbro](https://github.com/slatinsky/manifestbro) and, in the Homebrew Channel app,
turn **telnet ON** and **Block OS updates ON**. (This repo talks to the TV over root telnet.)

**2. Pick your wallpapers.**
```bash
./tools/wallpapers.sh --samples        # open sample photos (default)
# or --folder ~/Pictures/tv  |  --fetch <url>   — see Wallpapers below
```

**3. Run the setup** against the TV's IP. Point `GLASSHOUSE_DIR` at a clone of
[Glasshouse](https://github.com/rorygallagher2024/glasshouse):
```bash
git clone https://github.com/rorygallagher2024/glasshouse ~/glasshouse
TV_HOST=192.168.1.50 GLASSHOUSE_DIR=~/glasshouse ./setup/setup.sh
```
That installs Glasshouse, declutters, kills the screensaver, installs YouTube AdFree, and
deploys the launcher. Reboot once to confirm the power‑on behaviour.

Already set up and just changing wallpapers or the launcher? Skip to:
```bash
cd launcher && TV_HOST=192.168.1.50 ./install.sh     # deploy launcher + Always On
cd launcher && TV_HOST=192.168.1.50 ./ship.sh        # push just the files after an edit
```

---

## Wallpapers

`tools/wallpapers.sh` resizes to 1920px, builds thumbnails, and regenerates
`launcher/home/photos.js`. Then deploy with `launcher/ship.sh`. (Runs on macOS — uses `sips`.)

| Command | What it does |
|---|---|
| `./tools/wallpapers.sh --samples [N]` | Fetch N (default 8) open, scenic photos from [picsum.photos](https://picsum.photos). The "gallery it can fetch." |
| `./tools/wallpapers.sh --folder <dir>` | Use your own photos from a folder (jpg/png/webp/heic). |
| `./tools/wallpapers.sh --fetch <url>` | Pull every image URL found at `<url>` — a JSON array, a plain text list, or any web page. |
| `./tools/wallpapers.sh --clear` | Empty the gallery. |

You can also just add files to `launcher/home/photos/` and re‑run `--folder` on it.

---

## Remote controls

| Button | On the wallpaper |
|---|---|
| **Home** / **Up** | Open / close the apps |
| **Down** | HDMI inputs |
| **Left / Right** | Previous / next photo |
| **OK** on a photo | "Keep this photo" |
| **Back** | Back to the wallpaper |

(Home/Down behaviour is configurable in the launcher's Settings.)

---

## YouTube ads come back after a store update?

YouTube AdFree installs under the stock app id, so an LG app‑store update can overwrite it
with stock YouTube. The kit sets `appUpdateMode=manual` to prevent that; if ads ever return,
just re‑run `setup/install-youtube.sh`. (Upstream tracks a permanent fix in
[youtube-webos#47](https://github.com/webosbrew/youtube-webos/issues/47).) Press the **green**
remote button inside YouTube for its ad‑block / SponsorBlock settings.

---

## Undo

- **Screensaver back on:** set `general/screenSaverEnabled=on` via `luna-send` (or LG Settings).
- **Launcher off:** in the Glasshouse dashboard (`http://<ip>:8080`, Home tab) choose a different home; delete `/var/lib/webosbrew/init.d/70-aerial-always-on` and restart to remove Always On.
- **YouTube AdFree → stock:** `dev/remove` `youtube.leanback.v4`, then reinstall from the Content Store.
- **Glasshouse / root:** uninstall Glasshouse via the Homebrew Channel; rooting is left in place.

---

## Built on / credits

This project is glue around excellent upstream work — go star them:

- **[manifestbro](https://github.com/slatinsky/manifestbro)** — roots the TV. Check compatibility at **[cani.rootmy.tv](https://cani.rootmy.tv)**.
- **[webOS Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel)** — the root shell + app sideloading.
- **[Glasshouse](https://github.com/rorygallagher2024/glasshouse)** — the on‑TV home‑replacement + debloat service this repo drives.
- **[lgtv-grok](https://github.com/SuspectOnTheLam/lgtv-grok)** — the `bin/tvsh` + `bin/tv-push` root‑telnet helpers vendored in `*/bin/` (see `bin/LICENSE`).
- **[YouTube AdFree / youtube-webos](https://github.com/webosbrew/youtube-webos)** — the ad‑free YouTube app (downloaded from its release, not redistributed here).
- **[Inter](https://rsms.me/inter/)** — the UI font (`launcher/home/inter-LICENSE.txt`).
- **[picsum.photos](https://picsum.photos)** — the open sample wallpapers.

## License

MIT — see [LICENSE](LICENSE). Vendored and downloaded components keep their own licenses.
