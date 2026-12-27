# instakeys

A browser extension for Chrome and Firefox that adds keyboard hotkeys and a video
progress bar to Instagram on the web.
It is not published in any store; load it from this folder. There is no build step.

## Load in Chrome

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select this folder (the one containing `manifest.json`).
4. Reload any Instagram tab that was already open.

The extension stays installed after restarting Chrome. After editing the code, click the
reload icon on its card in `chrome://extensions`, then reload the Instagram tab.
Other Chromium browsers (Edge, Brave, ...) work the same way from their extensions page.

## Load in Firefox (140 or newer, 142 on Android)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and select `manifest.json` in this folder.
3. Reload any Instagram tab that was already open.

**A temporary add-on is removed when Firefox closes**, so repeat these steps after a restart.
After editing the code, click **Reload** on the same page.

To keep it installed, use Firefox Developer Edition, Nightly or ESR: set
`xpinstall.signatures.required` to `false` in `about:config`, zip the contents of this folder
(`zip -r ../instakeys.zip manifest.json src`), and install the zip from
`about:addons` → gear icon → **Install Add-on From File…**. Regular Firefox only installs
add-ons signed by Mozilla.

If the hotkeys do nothing, open `about:addons` → instakeys → **Permissions** and
check that access to `www.instagram.com` is allowed.

## Progress bar

A thin gradient bar along the bottom of the video on screen shows how far it has played. It is
for display only: clicks go through it to Instagram. Live videos have no bar.

## Hotkeys

| Action                       | Default              |
| ---------------------------- | -------------------- |
| Play / pause                 | `Space`              |
| Next reel / post / story     | `J`                  |
| Previous reel / post / story | `K`                  |
| Forward 5 seconds            | `L`                  |
| Back 5 seconds               | `H`                  |
| Speed up                     | `Shift` + `L`        |
| Speed down                   | `Shift` + `H`        |
| Mute / unmute                | `M`                  |
| Volume up                    | `Shift` + `K`        |
| Volume down                  | `Shift` + `J`        |

To change them, click the extension's toolbar icon (or open its options page), select a
hotkey and press the new combination. Changes apply to open tabs immediately.

- Hotkeys are ignored while you are typing in a comment, search box or message.
- Video hotkeys keep their normal browser behaviour when no video is on screen.
- `Space` on a button or link reached with `Tab` activates it, as usual.
- Speed (0.25× to 3×) carries over to the next video until you reload the tab.
  Volume is also remembered across reloads.
- Avoid combinations your browser reserves, such as `Ctrl` + `W`.

## Limitations

Instagram has no public page structure, so an update on their side can break things.

- Next/previous in stories and post pop-ups, and keeping Instagram's mute icon in sync, rely
  on button labels. English, Portuguese and Spanish are listed in `LABELS` in
  `src/content.js`; for another language, add its labels there.
- On photo stories there is no video, so the video hotkeys do nothing.

## Files

- `manifest.json`: extension manifest, shared by both browsers
- `src/content.js`: hotkey handling and progress bar on Instagram
- `src/shared.js`: action list, default hotkeys, key naming
- `src/options.*`: hotkey settings page
