# Chrome Web Store listing

Everything to paste into the Chrome Web Store developer dashboard. Update this file when a new site or permission is added, so the listing and the extension stay in step.

## Package

Upload `sandpaper-<version>-store.zip`, built by `tools/package.sh` into `tools/dist/`. It has `manifest.json` at the top level, which the store requires. The other zip, without `-store`, is for loading unpacked.

## Store listing tab

**Name** (from the manifest): Sandpaper

**Summary** (from the manifest description, 132 characters at most):
Community-made tweaks that smooth the rough spots on popular websites.

**Description:**

Sandpaper is a community collection of small fixes for the rough spots on websites you use every day. Each tweak smooths one annoyance on one site.

What it does today:

GitHub
- Use Show differences to highlight the words that differ between two sides of a pull request conflict. Sandpaper never edits your code.
- Preview what each Accept link will do. In a pull request's conflict editor, hovering "Accept current change", "Accept incoming change" or "Accept both changes" tints the lines that will be kept green and the lines that will be removed red, before you click.

IRCTC
- Remember the Hindi or English choice. The language pop-up stops coming back on every visit.
- Slim header while scrolling. The pinned header shrinks to one row once you scroll, and returns at the top of the page.

LinkedIn
- Save a feed post with the bookmark next to Send. Click the blue bookmark to unsave it. Works with English menus.

You stay in control. Every tweak has its own switch on the settings page, so you can turn off anything that gets in your way.

Private by design. Sandpaper collects nothing and sends nothing. Tweaks run only in your browser. The only thing it asks the network for is the latest version number from GitHub, when you open its menu.

Open source under the MIT licence. See every tweak with before and after pictures, report a rough spot, or contribute a fix:
https://and.github.io/sandpaper-extension/

**Category:** Tools (or Developer Tools while GitHub is the best-known tweak)

**Language:** English

**Images** (in `store/images/`):
- Store icon: `icons/icon128.png`
- Screenshots, 1280x800: `1-github-conflict-hover.png`, `2-irctc-remember-language.png`, `3-irctc-compact-header.png`, `4-settings.png`
- Small promo tile, 440x280: `small-promo-tile-440x280.png`

**Homepage URL:** https://and.github.io/sandpaper-extension/

**Support URL:** https://github.com/and/sandpaper-extension/issues

## Privacy practices tab

**Single purpose:**
Sandpaper applies small, optional fixes to rough spots in the interface of specific websites. Each fix changes how one page looks or behaves, and the user can switch each one on or off.

**Permission justification: storage**
Remembers which tweaks the user has switched off on the settings page. Nothing else is stored.

**Permission justification: host permissions (github.com, www.irctc.co.in, www.linkedin.com)**
Each tweak is a content script that runs only on the site it fixes: GitHub's pull request conflict editor, IRCTC's booking pages and LinkedIn's home feed. LinkedIn access lets Sandpaper add a bookmark next to Send and use the existing Save or Unsave menu action when you click it. The scripts change the page's appearance and behaviour in the browser. They read nothing from the page beyond what is needed to apply the fix and send nothing anywhere.

**Remote code:** No. All scripts ship inside the package.

**Data usage:** Sandpaper does not collect or use any user data. Tick none of the data categories, and tick the three certifications (no selling data, no use unrelated to the single purpose, no use for creditworthiness or lending).

**Privacy policy URL:** https://github.com/and/sandpaper-extension#privacy

## Distribution tab

Free, all regions, public.

## Before each store upload

1. Bump the version in `manifest.json` (the store refuses a version it has already seen).
2. Run `tools/package.sh` and upload the `-store.zip`.
3. If the update adds a new site, add its justification above and expect Chrome to ask existing users to accept the new permission.
