#!/bin/bash
# APKを作る。必要なもの：apt の aapt apksigner zipalign dalvik-exchange libandroid-23-java openjdk-21-jdk-headless、npm の three@0.170.0 esbuild
set -euo pipefail
cd "$(dirname "$0")"
KEYDIR="${KEYDIR:-$HOME/.android-keys/domino-kobo}"; OUT="${OUT:-out}"; NAME="${NAME:-domino-kobo-0.5.apk}"
SDK=/usr/lib/android-sdk/platforms/android-23/android.jar
B=$(mktemp -d /tmp/domino-build.XXXXXX); mkdir -p "$B/assets" "$B/classes" "$OUT"
node_modules/.bin/esbuild src/boot.js --bundle --minify --format=iife --target=chrome64 --charset=utf8 --legal-comments=none --outfile="$B/assets/game.js" --log-level=warning
cp src/index.html "$B/assets/"; cp app/licenses.txt "$B/assets/"
javac -nowarn --release 8 -encoding UTF-8 -cp "$SDK" -d "$B/classes" app/java/app/dominokobo/game/*.java
dalvik-exchange --dex --min-sdk-version=26 --output="$B/classes.dex" "$B/classes"
aapt package -f -M app/AndroidManifest.xml -S app/res -A "$B/assets" -I "$SDK" -0 arsc -F "$B/raw.apk" >/dev/null
(cd "$B" && aapt add raw.apk classes.dex >/dev/null)
zipalign -f -p 4 "$B/raw.apk" "$B/aligned.apk"
if [ ! -f "$KEYDIR/domino.p12" ]; then
  mkdir -p "$KEYDIR"; (umask 077; head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > "$KEYDIR/pass.txt")
  keytool -genkeypair -storetype PKCS12 -keystore "$KEYDIR/domino.p12" -storepass:file "$KEYDIR/pass.txt" -alias domino -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Domino Kobo"
fi
apksigner sign --ks "$KEYDIR/domino.p12" --ks-type PKCS12 --ks-key-alias domino --ks-pass "file:$KEYDIR/pass.txt" --min-sdk-version 26 --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out "$OUT/$NAME" "$B/aligned.apk"
ls -l "$OUT/$NAME"
