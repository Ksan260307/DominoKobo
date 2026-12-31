#!/bin/bash
# iPadなどのブラウザーで開く1枚のページを作る：out/domino-kobo-web.html（スクリプトも全部この中）
set -euo pipefail
cd "$(dirname "$0")"; OUT="${OUT:-out}"; B=$(mktemp -d /tmp/domino-web.XXXXXX); mkdir -p "$OUT"
node_modules/.bin/esbuild src/boot.js --bundle --minify --format=iife --target=safari15 --charset=utf8 --legal-comments=none --define:__WEB__=true --outfile="$B/game.js" --log-level=warning
node web.mjs "$B/game.js" "$OUT/domino-kobo-web.html"
ls -l "$OUT/domino-kobo-web.html"
