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
5. Add a `tweak.json` next to the script so the tweak appears in the gallery (see below).
6. Open a pull request that says what the tweak changes and how to try it.

To turn a tweak off, remove its block from `manifest.json` and reload the extension.

## Gallery

Every tweak is shown on the gallery site with the rough spot, the fix, and its contributors. The site is built from each tweak's `tweak.json` by `node site/build.js` and published to GitHub Pages when `main` changes.

A `tweak.json` looks like this:

```json
{
  "title": "Short name of the fix",
  "problem": "What is confusing or slow on the site today.",
  "fix": "What the tweak changes.",
  "page": "Where on the site it applies",
  "contributors": ["your-github-username"],
  "status": "working",
  "last_checked": { "date": "2026-12-08", "how": "manual" },
  "media": { "before": "media/before.png", "after": "media/after.gif" }
}
```

- `media` paths are relative to the tweak's folder. Use a PNG, JPG, GIF or WebP image, or an MP4 or WebM clip. Leave a slot as `null` until you have a capture.
- Capture from a public demo page, not from private work, since the gallery is public.
- `status` is one of `unverified`, `working`, `broken` or `built-in` (the site fixed it itself).
- `last_checked` records when the tweak was last confirmed on the live site and `how`: `manual` (someone tried it) or `automated` (the live check). It is required for every status except `unverified`, where it is left out.
