#!/bin/sh
# 指の操作の試験を全部の条件で走らせる：sh test/touch.sh <APK用のフォルダ> <ページのhtml> [NGを何行まで出すか]
cd "$(dirname "$0")"; one() { timeout 560 node touch.mjs "$1" $2 > /tmp/touch_$2.log 2>&1; }
for s in standard bars small slow late old; do one "$1" $s & done; wait; for s in ipad mini ipad9 pro; do one "$2" $s & done; wait; for s in tabs low upright split; do one "$2" $s & done; wait
for s in standard bars small slow late old ipad mini ipad9 pro tabs low upright split; do grep -v '^ok' /tmp/touch_$s.log | head -${3:-15}; done
