## What this changes

<!-- One or two sentences. Link the rough-spot issue if there is one. -->

## How to try it

<!-- The demo page address, and what to do there. -->

## Checklist for a new tweak

- [ ] The tweak is in its own folder, `tweaks/<site>/<what-it-does>/`.
- [ ] `manifest.json` has a block for it with the narrowest `matches` that works.
- [ ] `tweak.json` is filled in, including `demo_url` (or an explanation above of why there is none).
- [ ] Before and after captures are in `media/`, taken from a demo page, with nothing private in them.
- [ ] The README's tweak table has a row for it.
- [ ] `node tools/check-tweaks.js` and `node site/build.js` pass.
- [ ] The tweak makes no network requests, collects no data and loads no remote code.
