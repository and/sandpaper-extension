# Sandpaper

<img src="icons/icon128.png" width="64" height="64" alt="Sandpaper icon">

A community collection of small fixes that smooth the rough spots on popular websites, shipped as one Chrome extension. Each fix is a self-contained tweak, and anyone can contribute one.

## Install

1. Download `sandpaper-<version>.zip` from the [latest release](https://github.com/and/sandpaper-extension/releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and pick the unzipped folder.

To update, download the newer release, replace the folder's contents, and click the reload icon on the extension card.

Sandpaper collects nothing. Tweaks run only in your browser and make no network requests.

### From source

Clone this repository and load its folder with "Load unpacked". After changing any file, click the reload icon on the extension card and refresh the page.

## Tweaks

### GitHub (`tweaks/github/`)

| Tweak | What it does |
| --- | --- |
| `conflict-hover` | In the web conflict editor, hovering Accept current / incoming / both tints the lines that will be kept (green) and removed (red). |

## Get involved

- **Found a rough spot on a site?** [Open a "Rough spot" issue](https://github.com/and/sandpaper-extension/issues/new?template=rough-spot.yml) with the page address and a screenshot. No code needed.
- **A tweak stopped working?** [Open a "Broken tweak" issue](https://github.com/and/sandpaper-extension/issues/new?template=broken-tweak.yml).
- **Want to build a tweak?** Read [CONTRIBUTING.md](CONTRIBUTING.md). It covers the files a tweak needs, the public demo page we test against, before and after captures, and the rules every tweak must follow.

To turn a tweak off, remove its block from `manifest.json` and reload the extension.

## Gallery

Every tweak is shown on the [gallery site](https://and.github.io/sandpaper-extension/) with the rough spot, the fix, its contributors and when it was last checked. The site is built from each tweak's `tweak.json` by `node site/build.js` and published to GitHub Pages when `main` changes.

## Releases

To publish a release, raise the version in `manifest.json`, then open the Actions tab, choose **Release** and click **Run workflow**. It builds the extension zip and publishes it as a GitHub release. Pushing a matching tag such as `v0.1.2` does the same.

## Licence

[MIT](LICENSE). By contributing, you agree that your contribution is released under the same licence.
