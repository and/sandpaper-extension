# Sandpaper

<img src="icons/icon128.png" width="64" height="64" alt="Sandpaper icon">

A community collection of small fixes for rough spots on popular websites, shipped as one Chrome extension. See every tweak, with before and after captures, in the [gallery](https://and.github.io/sandpaper-extension/).

Sandpaper collects nothing. Tweaks run only in your browser and make no network requests. The only request the extension makes is from its menu, which asks GitHub for the latest version number when you open it.

You choose what runs: the settings page lists every site and tweak with a switch for each. Open it from the Sandpaper menu, under "Settings".

## Install

1. Download the zip from the [latest release](https://github.com/and/sandpaper-extension/releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and pick the unzipped folder.

## Tweaks

| Site | Tweak | What it does |
| --- | --- | --- |
| GitHub | `conflict-hover` | In the web conflict editor, hovering an Accept link shows which lines will be kept and which removed. |
| GitHub | `conflict-diff` | In the web conflict editor, a "Show differences" link highlights the words that differ between the two sides of a conflict. |
| IRCTC | `remember-language` | Remembers your Hindi or English choice so the language pop-up stops coming back. |
| IRCTC | `compact-header` | Shrinks the tall pinned header to one slim row while you scroll. |
| LinkedIn | `quick-save` | Save or unsave a feed post with the bookmark next to Send (English menus). |

## Get involved

- **Found a rough spot?** [Report it](https://github.com/and/sandpaper-extension/issues/new?template=rough-spot.yml). No code needed.
- **A tweak stopped working?** [Report a broken tweak](https://github.com/and/sandpaper-extension/issues/new?template=broken-tweak.yml).
- **Want to build a tweak?** Read the [contributing guide](CONTRIBUTING.md).
- **Who built these?** See the [contributors](https://and.github.io/sandpaper-extension/#contributors).

## Privacy

Sandpaper collects nothing and sends nothing. Tweaks run only in your browser, on the sites they fix. Your choice of which tweaks are switched off stays in your browser. The only network request the extension makes is when you open its menu: it asks GitHub for the latest version number, at most once every six hours.

To turn a tweak off, open the Sandpaper menu and choose "Switch tweaks on or off".

## Tests

A scheduled live check opens real pages with the extension loaded and raises an issue when a tweak stops working, for example because a site changed its markup. Setup and details are in [`tests/live/README.md`](tests/live/README.md).

## Licence

[MIT](LICENSE)
