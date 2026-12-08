#!/usr/bin/env bash
# Builds the installable extension zip: only the files Chrome needs.
# Usage: tools/package.sh            -> tools/dist/sandpaper-<version>.zip (for loading unpacked)
#                                   and tools/dist/sandpaper-<version>-store.zip (for the Chrome Web Store,
#                                   which wants manifest.json at the top level of the zip)
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p "require('./manifest.json').version")
out="tools/dist/sandpaper-$version"
rm -rf tools/dist && mkdir -p "$out"
cp manifest.json LICENSE "$out/"
mkdir -p "$out/icons" && cp icons/*.png "$out/icons/"
cp -r popup options core "$out/"
mkdir -p "$out/assets" "$out/site"
cp -r assets/fonts "$out/assets/fonts" && cp assets/ui.css "$out/assets/"
cp site/sites.json "$out/site/"   # site names, for the menu and settings page
# Scripts, styles and each tweak's description (shown in the menu). Captures stay out of the package.
find tweaks -type f \( -name '*.js' -o -name '*.css' -o -name 'tweak.json' \) -print0 | while IFS= read -r -d '' f; do
  mkdir -p "$out/$(dirname "$f")" && cp "$f" "$out/$f"
done
# Every file the manifest points at must be in the package.
node -e '
const m = require("./'"$out"'/manifest.json"), fs = require("fs");
const files = [...Object.values(m.icons || {}), ...Object.values((m.action || {}).default_icon || {}), ...((m.action || {}).default_popup ? [m.action.default_popup] : []), ...(m.options_ui ? [m.options_ui.page] : []),
  ...(m.content_scripts || []).flatMap((c) => [...(c.js || []), ...(c.css || [])])];
const missing = files.filter((f) => !fs.existsSync("'"$out"'/" + f));
if (missing.length) { console.error("Missing from package: " + missing.join(", ")); process.exit(1); }
'
(cd tools/dist && zip -qr "sandpaper-$version.zip" "sandpaper-$version")
(cd "$out" && zip -qr "../sandpaper-$version-store.zip" .)
echo "tools/dist/sandpaper-$version.zip"
