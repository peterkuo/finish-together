# Finish Together

A backward kitchen timer for iPhone, iPad, Android phones and tablets, and desktop browsers. Enter multiple dishes and their cooking times (or load a built-in preset menu), press **Finish Together** or choose a target serving time, and watch the circular dial count down each dish’s start cue so everything lands on the table hot at once.

**Live site:** [https://peterkuo.github.io/finish-together/](https://peterkuo.github.io/finish-together/)  
**More apps:** [TaiOne Web Apps Directory](https://peterkuo.github.io/webApps/)

> Status: **v002 · Beta** — core workflow and review top fixes verified, awaiting real-device polish before dropping Beta.

## Features

- **Circular kitchen timer dial**: Minimal SVG bezel with 60 precision ticks and concentric dish arcs converging at 12 o’clock.
- **Backward scheduling**: Start immediately (**Finish Together**) or choose a **Serve at** clock time (automatically advances to tomorrow if today is too soon).
- **Start order timeline & audio cues**: Automatically sorts dishes from earliest start to shortest cook time, highlights due dishes, plays synthesized Web Audio chimes (with three selectable tones and a **Test chime** button), and supports optional vibration.
- **Clock-drift & Wake Lock guards**: All countdowns compute directly from `Date.now()` timestamps so switching apps or locking the screen never causes drift. Requests the Screen Wake Lock API while running (with zero silent-audio hacks).
- **Presets & private menu sharing**: One-tap Breakfast, Home dinner, and Pasta night presets. Share a menu via the URL fragment (`#menu=...`) with zero server uploads.
- **Undo & safe stop**: Removing a dish offers an instant Undo toast; stopping an active schedule requires a second confirmation tap.

## Limits & browser notes

- Browsers may pause audio alerts while the tab is in the background or the screen is locked. Keep the page visible while cooking; returning immediately resyncs every countdown to the exact clock.
- Screen Wake Lock availability depends on your device, OS, and battery saver mode.
- Chimes require an initial user interaction (tapping **Finish Together** or **Test chime**) and respect the device mute switch.

## Page views & privacy

Your dish lists, schedules, and preferences stay strictly in your browser’s local storage. Shared menu links encode only dish names and minutes in the `#` fragment, which is never sent to any server.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/finish-together/`. The request uses a fixed title and a random cache buster, excluding URL parameters, fragments, user input, and actions. Local previews, offline launches, and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy—use **? → Check for updates and install** to upgrade it. Active timers block automatic reload so cooking is never interrupted.

With the page focused, press `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a standalone single-file copy that stays on the downloaded version forever, even online.

For **iPhone / iPad**, use Safari’s Share menu → Add to Home Screen. For **Android**, open Chrome’s menu → Install or Add to Home screen. Open once online to cache the app.

## Languages

Automatic uses the browser’s primary language (falling back to English if unsupported). Choose from 18 languages in the top bar: English, 繁體中文, 简体中文, 日本語, 한국어, Español, Português, Français, Deutsch, Italiano, Русский, Türkçe, العربية (RTL), हिन्दी, বাংলা, Bahasa Indonesia, Tiếng Việt, and ไทย.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/). To publish an authorized release on clean `main`, use `node tools/publish.mjs` (or run `node tools/publish-app.mjs finish-together --publish --queue` from `webapp-kit` to enqueue directory sync).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Rights](docs/RIGHTS.md)
