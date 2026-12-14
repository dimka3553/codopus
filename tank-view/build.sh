#!/bin/sh
# Builds the public tank into site/tank-view/ from the Codopus app's tank scene, so a visited tank on codopus.ai looks and
# moves as it does in the app. Run it again whenever the app's tank scene changes:
#   sh tank-view/build.sh <the Codopus app checkout, with its packages installed>
set -e
APP_DIR=$(cd "${1:?usage: sh tank-view/build.sh <app checkout>}" && pwd)
export APP_DIR NODE_ENV=production
here=$(cd "$(dirname "$0")" && pwd)
cd "$APP_DIR/apps/web"
./node_modules/.bin/vp build --config "$here/vite.config.mjs" --logLevel warn
ls -la "$here/../site/tank-view" | head -5
du -sh "$here/../site/tank-view"
