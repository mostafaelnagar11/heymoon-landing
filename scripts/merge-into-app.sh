#!/bin/sh
# Puts the landing into the app's build, so the existing pipeline uploads one folder as it does today
# (edge/README.md, "Deploying"). Run after both builds:
#
#   scripts/merge-into-app.sh <app dist>            e.g. ../moontech/services/service-heymoon/apps/web/dist
#
# - the app's shell index.html becomes app.html (the edge function serves it for the app's routes);
# - the landing's files are copied over the app's: index.html, en/, 404.html, sitemap.xml, robots.txt,
#   llms.txt and its hashed /assets/ files (hashes do not collide; shared icons are the same files).
set -eu
APP="${1:?usage: scripts/merge-into-app.sh <app dist>}"
SITE="$(cd "$(dirname "$0")/.." && pwd)/dist"
[ -f "$SITE/index.html" ] || { echo "no landing build in $SITE: run bun run build" >&2; exit 1; }
[ -f "$APP/index.html" ] || { echo "no app build in $APP" >&2; exit 1; }
mv "$APP/index.html" "$APP/app.html"
cp -R "$SITE"/. "$APP"/
echo "merged: $APP now holds the landing (index.html, en/, 404.html) and the app shell (app.html)"
