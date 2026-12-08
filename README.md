# Sandpaper

<img src="icons/icon128.png" width="64" height="64" alt="Sandpaper icon">

A community collection of small fixes that smooth the rough spots on popular websites, shipped as one Chrome extension. Each fix is a self-contained tweak, and anyone can contribute one.

## Install

1. Open `chrome://extensions` and turn on Developer mode.
2. Click "Load unpacked" and pick this folder.
3. After changing any file, click the reload icon on the extension card and refresh the page.

## Tweaks

### GitHub (`tweaks/github/`)

| Tweak | What it does |
| --- | --- |
| `conflict-hover` | In the web conflict editor, hovering Accept current / incoming / both tints the lines that will be kept (green) and removed (red). |

## Contributing a tweak

Noticed something on a site that is confusing or slower than it should be? Open an issue describing it, or send a pull request with a tweak that fixes it.

1. Create `tweaks/<site>/<what-it-does>/` with a `content.js` and, if needed, a `styles.css`.
2. Wrap the script in an IIFE and give its CSS classes a prefix of their own (`conflict-hover` uses `chp-`).
3. Add a block for it to `content_scripts` in `manifest.json`, with the narrowest `matches` that works.
4. Add a row to the site's table above (or a new site section).
5. Open a pull request that says what the tweak changes and how to try it.

To turn a tweak off, remove its block from `manifest.json` and reload the extension.

## Tests

A scheduled live check opens real pages with the extension loaded and raises an issue when a tweak stops working, for example because a site changed its markup. Setup and details are in [`tests/live/README.md`](tests/live/README.md).
