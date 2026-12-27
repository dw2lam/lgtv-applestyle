# lgtv-applestyle

Turn a rooted LG webOS TV into a calm, **Apple‑TV‑style home**: a full‑screen photo
wallpaper with the clock and weather, and the TV's apps and inputs one button away.
Plus a one‑command declutter that strips LG's ads, telemetry, promotional apps and background services,
and installs an ad‑free YouTube.

It comes with eight sample landscapes, so it looks right the moment it's installed.
Swap in your own photos with one command (see [Wallpapers](#wallpapers)).

> Works on the LG TVs that [can be rooted](https://cani.rootmy.tv) — tested on webOS 10.3.1
> and 11.2.0. See [Undo](#undo) to go back.
> Not affiliated with LG or Apple.

---

## Features

**The launcher ("Aerial")**
- **Wallpaper first.** One photo fills the screen, with the clock and weather over it.
- **Apps on demand.** Press **Home** or **Up** for your apps and inputs. The wallpaper slides up and melts into a blur behind them.
- **Your apps, your order.** Hold **OK** on an app to move it, take it off the home row or add others. **All Apps**, the card at the end of the row, has everything on the TV (see [Apps](#apps)).
- **The same drawer over any app.** Press **Input** while something is on: a compact sheet slides up with your apps and inputs, and what you were watching keeps playing, blurred behind it.
- **Inputs named after what's plugged in.** A console or computer shows up as "PlayStation 5" or "MacBook Pro" when it tells the TV its name (see [Inputs](#inputs)).
- **Weather for your city.** Search for it on the TV. The Weather page has a moving sky, the next hours and an 8‑day forecast.
- **Always On, if you want it.** Turn it on and the TV shows the wallpaper all day without ever switching itself off. It's off by default (see [Always On](#always-on-and-oled-tvs)).
- **Turns itself off.** Choose how long the TV may sit unused before it switches off, or set a sleep timer for tonight (see [Turning off](#turning-off)).
- **The wallpaper is the screen saver.** An app or empty input left alone for 10 minutes gives way to the wallpaper, and LG's own screen saver is switched off. Anything still playing is left alone.
- **Readable on any photo.** Text turns dark by itself where a photo is bright.
- **Sleeps in stages at night.** It dims from an hour after sunset. From midnight to 9 AM it shows black versions of your photos that keep changing, with no clock or weather and the backlight turned down, or switches the screen off. Every part is adjustable (see [Night](#night)).
- **Your photos, your pace.** Keep one photo or change it every 10 seconds to 1 week, and shift the picture to prevent burn‑in.
- **Light.** Plain HTML, CSS and JavaScript with no build step, and never more than two full‑size photos in memory.

**The setup kit**
- **Declutter** through [Glasshouse](https://github.com/rorygallagher2024/glasshouse): uninstalls LG's games, promotions and ad channels, turns off ads, telemetry and tracking consents, and removes promotional apps LG pushes later.
- **Less in the background**, as part of the declutter: switches off LG services this setup has no use for, and stops LG loading its channels, browser and Prime Video ahead of time (see [Background services](#background-services)).
- **Ad‑free YouTube**: installs [YouTube AdFree](https://github.com/webosbrew/youtube-webos), with SponsorBlock, and stops apps updating themselves so it stays installed.
- One script, `setup/setup.sh`, runs all of it on an already rooted TV.

---

## How it works

An LG TV, once [rooted](https://github.com/slatinsky/manifestbro) and running the
[Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel), can run
[Glasshouse](https://github.com/rorygallagher2024/glasshouse) — a small on‑TV service
(port 8080) that can replace the Home screen with your own web app and drive a debloat API.
This repo is that web app (the launcher) plus the scripts that drive the API.

```
launcher/   the Aerial home screen (web app served by Glasshouse as the "own" home),
            and in drawer/ the sheet that the Input button opens over other apps
setup/      declutter, YouTube AdFree, and setup.sh that runs everything
tools/      wallpapers.sh — choose the wallpapers
```

---

## Quick start

**1. Root the TV (one time).** Check your model at <https://cani.rootmy.tv>, then root with
[manifestbro](https://github.com/slatinsky/manifestbro) and, in the Homebrew Channel app,
turn **telnet ON** and **Block OS updates ON**. (This repo talks to the TV over root telnet.)

**2. Pick your wallpapers**, or skip this and keep the samples.
```bash
./tools/wallpapers.sh --folder ~/Pictures/tv
```

**3. Check what gets removed.** Open [`setup/declutter.sh`](setup/declutter.sh) and delete the line of
anything you use from the four lists at the top. They include Pluto TV, Tubi, Sling and Alexa
(uninstalled), Live TV and LG's web browser (hidden), and support for USB webcams (switched off).

**4. Run the setup** against the TV's IP. Point `GLASSHOUSE_DIR` at a clone of
[Glasshouse](https://github.com/rorygallagher2024/glasshouse):
```bash
git clone https://github.com/rorygallagher2024/glasshouse ~/glasshouse
TV_HOST=192.168.1.50 GLASSHOUSE_DIR=~/glasshouse ./setup/setup.sh
```
That installs Glasshouse, declutters, installs YouTube AdFree and puts the launcher on the TV.
Restart the TV once to check that it starts on the wallpaper.

You need a Mac on the same network as the TV, with `python3` (`xcode-select --install`). If macOS asks
whether python3 may accept incoming connections, allow it: the TV downloads its files from your Mac.

Already set up and just changing wallpapers or the launcher? Skip to:
```bash
cd launcher && TV_HOST=192.168.1.50 ./install.sh     # deploy launcher + its helper + the Input drawer
cd launcher && TV_HOST=192.168.1.50 ./ship.sh        # push just the files after an edit
cd launcher && TV_HOST=192.168.1.50 ./drawer.sh      # the same for the drawer
```

---

## Wallpapers

`tools/wallpapers.sh` runs on a Mac with nothing to install. It fits each photo to 1920×1080
(filled and centred), turns phone photos the right way up and makes the thumbnails. Your own files are
only read, and if something goes wrong the current wallpapers stay as they are.

| Command | What it does |
|---|---|
| `./tools/wallpapers.sh --folder <dir>` | Use the photos in a folder (JPEG, PNG, WebP, HEIC, TIFF), replacing the current ones |
| `./tools/wallpapers.sh --add <dir or file>` | Add photos to the current ones |
| `./tools/wallpapers.sh --fetch <url>` | Use every picture listed at a web address: a JSON or text list, or a web page. Pictures under 1280 pixels wide are skipped |
| `./tools/wallpapers.sh --samples [N]` | Go back to the samples (8, or up to 12) |
| `./tools/wallpapers.sh --refresh` | Rebuild the list after you delete files from `launcher/home/photos/` |
| `./tools/wallpapers.sh --clear` | No photos: a plain gradient |

Then send them to the TV: `cd launcher && TV_HOST=192.168.1.50 ./ship.sh`. About 100 photos fit
(Glasshouse takes launchers up to 50 MB).

---

## Weather location

Out of the box the launcher uses the main city of the TV's time zone. To change it:

- **On the TV:** Settings → **Weather Location**, or **Change Location** on the Weather page. Type the first few letters and pick your town.
- **On your phone or computer:** in the Glasshouse dashboard (`http://<tv-ip>:8080`), on the Home tab, type it into **Weather location**, for example `Portland, Maine`.

Temperatures follow the location, Fahrenheit or Celsius, unless you choose one in Settings. Weather and
city search come from [Open‑Meteo](https://open-meteo.com), which needs no account or key. It
receives the city you type and its coordinates.

---

## Apps

**On the home row**, hold **OK** on an app until it lifts. **Left** and **Right** move it, **OK** puts it down, and **Back** puts it
back where it was. **Down** goes to the trash can under the app, and only **OK** on that takes the app off the row.
**Add Apps**, to the right of it, lists what isn't on the row yet; the app you choose lands next to the one you were holding, ready to be moved.
With a pointer, hold the click, point to the new place and click again.

**All Apps**, the card at the end of the row, has every app on the TV, sorted by name or with the home row's first. **OK** opens
one. Hold **OK** to add it to the home row or remove it, then press **OK** again to confirm. Removing an app from the row
doesn't uninstall it. The card can be moved like any app, but not removed.

LG's own "Apps", where you install new ones, is called **LG App Store** here and starts out in All Apps only.

The drawer that the Input button opens shows the same apps in the same order. An order set here goes before the one on
the Glasshouse dashboard.

---

## Inputs

Each input button shows the best name the TV has for that port:

1. The name you gave it in the Glasshouse dashboard.
2. The name the device sends over HDMI‑CEC. On a PlayStation 5 that is **Settings → System → HDMI → Enable HDMI Device Link**.
3. The name many consoles and computers send along with their picture.
4. `HDMI 1`, `HDMI 2` and so on, if the device sends no name.

The buttons update when you plug something in. Ports with nothing plugged in are dimmed.

### The Input button

**Input** opens the drawer over whatever is on. Press it again for the next input, or use the arrows; **OK** opens, **Back**
closes, and it goes away by itself after 10 seconds. The green dot marks the input you are on, and the time is beside the Home button.

- **Up to webOS 10** the drawer is an app of its own, and Glasshouse's Remote Keys gives it the button.
- **On webOS 11** the button always opens LG's input picker, so the drawer is mounted over that app's folder at each start. LG's files are not changed.
- The glass is a small still picture of the screen, taken as the drawer opens, blurred, and deleted at once. It never leaves the TV. Protected films come out black, which leaves plain dark glass.
- It stays loaded so that it opens at once, which takes about 25 MB of memory.
- Tried on webOS 10.3.1 and 11.2.0.

---

## Background services

The declutter also leaves the TV more memory for what is on screen by switching these off. Each change goes through Glasshouse, which keeps it after a restart. To keep one, delete its line in [`setup/declutter.sh`](setup/declutter.sh) first.

| Off | What goes with it |
|---|---|
| `contentminer` | Recognising what you watch, for ads |
| `nudge` | LG's tips and offers |
| `remotelogger`, `servicelogger` | Logs of the apps and consoles you use |
| `mycar` | Car status in LG's Home Hub |
| `camera` | Webcams plugged in over USB |
| LG Channels, web browser, membership and Prime Video loaded ahead of time | They still open, a few seconds slower the first time |

YouTube, Netflix, AirPlay, voice search and the LG account are left alone. Switch everything back with `TV_HOST=<ip> ./setup/quiet.sh undo`. Without `undo`, the same script does only this part, for a TV you don't want to declutter.

---

## Remote controls

| Button | On the wallpaper | With the apps open |
|---|---|---|
| **Home** | Opens the apps | Closes them |
| **Up** or **OK** | Opens the apps | Moves up; opens the selected app |
| **Down** | Opens the inputs | Moves down, then closes |
| **Left / Right** | Previous or next photo | Moves along the row |
| **Pause / Play** | Keeps this photo; lets photos change again | The same |
| **Back** | | Goes back |
| **Input** | Opens the [drawer](#the-input-button), here and over any app | The same |

You can change what Home and Down do in Settings, the gear button beside the inputs.

---

## Night

A wallpaper nobody has touched for 5 minutes goes through two stages. Any button brings it straight back, and
apps, films and HDMI inputs are never dimmed. Everything about standby, sleep and waking is in one place:
**Settings → Standby and Sleep**, with tonight's times at the top. It is all on the Glasshouse dashboard too.

| Setting | At first | What it does |
|---|---|---|
| Dim at Night, Dim From, Dim To | On, 1 hour after sunset, 25% | Darkens the wallpaper. Sunset follows the weather location; without one it starts at 9 PM. Or pick a fixed hour |
| Sleep at Night, Sleep From | On, 12 AM | The darker second stage |
| While Asleep | Dark Photos | Black versions of your photos, or **Screen Off** |
| On Weekends | Same as Weekdays | **Screen Off** or **Dark Photos** sleeps from the start of Saturday until Wake At on Monday. Any button wakes the TV, and it goes back to sleep once left alone |
| Photo Brightness | Dark | How bright the brightest parts may be |
| Change Photo Every | 5 minutes | Each photo also lands in a slightly different place |
| Backlight | 10% | The level while asleep. Yours comes back on waking |
| Show Clock and Weather | Off | Shows them dimly |
| Wake At | 9 AM | Ends both stages |
| Dim and Sleep After | 5 minutes | How long without a button press |

If you don't want the TV lit all night, choose **Screen Off**. It is also the kindest to the panel.

---

## Turning off

Both are in Settings → Standby and Sleep, and a notice comes a minute before. Press any button then to keep the TV on.

- **Turn Off After** switches the TV off once nobody has pressed a button for that long and nothing is playing: no video or
  music, and no picture from an HDMI device. **TV Default** leaves it to LG's own settings. It does nothing while Always On is
  on. It needs to have seen the remote used since the TV was last switched on at the wall or restarted.
- **Sleep Timer** switches the TV off once, after 15 minutes to 3 hours, whatever is playing.

---

## Always On and OLED TVs

LG's own screen saver is switched off, whatever you choose here: an app nobody has touched for 10 minutes gives way to the wallpaper instead.

LG's automatic power‑off is another matter. Always On is off by default, so it works as you have it set, and it can come in
before the launcher gets to dim or sleep at night. To keep the wallpaper up all day, turn on Always On in Settings → Standby
and Sleep. From then on **the TV won't switch itself off**, so use the remote's power button. Turning Always On off again
switches LG's automatic power‑off back on.

Change the 10 minutes, or choose
Never, under **Return to Wallpaper** in Settings → Standby and Sleep. It stays out of the way while video or music is playing, or while an HDMI
device is sending a picture; a paused video counts as left alone. If the TV can't tell, the app stays, so an app
that never reports its state may not give way. Live TV always stays. It needs to have seen the remote used since the TV was
last switched on at the wall or restarted. After a power cut or restart, a TV that comes back on an empty input opens the wallpaper after about half a minute. What it did is logged on the TV in `/tmp/aerial-always-on.log`.

On an OLED TV, leave **Shift to Prevent Burn‑In** on (the default) and let the photos change. For less risk,
also turn off **Show Clock and Weather** in Standby and Sleep so that the clock and weather only appear with the apps, or leave Always On off.

---

## YouTube ads come back after a store update?

YouTube AdFree installs under the stock app id, so an LG app‑store update can overwrite it
with stock YouTube. The kit sets `appUpdateMode=manual` to prevent that; if ads ever return,
just re‑run `setup/install-youtube.sh`. (Upstream tracks a permanent fix in
[youtube-webos#47](https://github.com/webosbrew/youtube-webos/issues/47).) Press the **green**
remote button inside YouTube for its ad‑block / SponsorBlock settings.

---

## Undo

- **LG's automatic power‑off:** if you turned Always On on, turn it off in Settings → Standby and Sleep. It comes back within 15 seconds.
- **Launcher off:** in the Glasshouse dashboard (`http://<ip>:8080`, Home tab) choose a different home, then run `/var/lib/webosbrew/init.d/70-aerial-always-on remove` on the TV. That also brings LG's screen saver back.
- **The Input button:** `cd launcher && TV_HOST=<ip> ./drawer.sh remove` gives it back to LG.
- **Background services:** `TV_HOST=<ip> ./setup/quiet.sh undo`.
- **Removed apps:** reinstall them from LG's Content Store. Hidden ones can be shown again on the dashboard.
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
- **[Geist](https://github.com/vercel/geist-font)** — the UI font, under the SIL Open Font License (`launcher/home/geist-LICENSE.txt`).
- **[Open‑Meteo](https://open-meteo.com)** — weather and city search (data under CC BY 4.0).
- **Sample wallpapers** — from [Unsplash](https://unsplash.com/license) through [picsum.photos](https://picsum.photos), by [Paul E. Harrer](https://unsplash.com/photos/TI-B-TNYJMU) (peak), [Matteo Minelli](https://unsplash.com/photos/hlnucYOsL-c) (lake), [Tim de Groot](https://unsplash.com/photos/yNGQ830uFB4) (dunes), [Monika Majkowska](https://unsplash.com/photos/Nq8LdWC7HnM) (bay), [Kenneth Thewissen](https://unsplash.com/photos/D76DklsG-5U) (meadow), [Greg Shield](https://unsplash.com/photos/Du30R57aCyM) (range), [Kelly Sikkema](https://unsplash.com/photos/X7dy114KWs4) (dusk), [Paula Borowska](https://unsplash.com/photos/04paG2PxKGs) (beach).

## License

MIT — see [LICENSE](LICENSE). Vendored and downloaded components keep their own licenses.
