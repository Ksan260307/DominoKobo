# ドミノ工房

盤を指でなぞるとドミノの列が並び、最後まで倒して遊ぶ 3D ゲームです。スマホ・iPad・PC のブラウザで動きます。
Claude Duet で作りました（版 0.5）。

## 遊び方

1. **なぞる** — 盤をなぞると、ドミノの列が並びます。列の横からなぞり始めると枝分かれします
2. **仕掛け** — 鐘・シーソー・はね橋・大砲・花火などを、列の上へ引っぱって置きます
3. **たおす！** — 倒れている間は、スロー・追いかけ・全体の見方に切り替えられます

- 見本の盤が 20 個あり、空いているところに自分のドミノをつぎ足せます
- 作った盤は、名前をつけて保存できます

## 動かす

`docs` をそのまま Web ページとして開きます。外部との通信はありません。

```powershell
python -m http.server 5309 --bind 127.0.0.1 --directory docs
```

<http://127.0.0.1:5309/> を開きます。盤はブラウザの中（localStorage）に保存されるので、ポートやブラウザを変えると別の保存になります。

## 中身

| 場所 | 中身 |
| --- | --- |
| `docs/index.html` | できあがったページ。プログラムと three.js を 1 つにまとめ、圧縮したもの |
| `src/` | ゲーム本体のソース。ページと Android 版で同じものを使う |
| `app/` | Android 版（WebView でゲームを開く）とアイコン |
| `build_apk.py`・`web.sh`・`web.mjs` | Android 版とページを作る |
| `test/`・`tools/` | 試験と、見本の盤 20 個の設計図・それを焼く道具 |
| `開発メモ.md`・`素材と出どころ.md` | しくみ・試験の使い方と、使った素材 |
| `THIRD_PARTY_LICENSES.md` | 使っているライブラリのライセンス |

## 作り直す

[Node.js](https://nodejs.org/) が要ります。

```powershell
npm install
npm run web
```

`out/domino-kobo-web.html` ができます。`docs/index.html` は、これを置いたものです。

### Android 版

ほかに、Python 3.11 以上、JDK 17 以上、Android SDK（build-tools と platforms）が要ります。場所は `ANDROID_HOME` と `JAVA_HOME` で教えます。

```powershell
npm run apk
```

`out/domino-kobo-0.5.apk` ができます。署名鍵は、このリポジトリに入っていません。
はじめて作るときだけ `python build_apk.py --new-key` で鍵を作ります。置き場所は、リポジトリと同じドライブの `git/AndroidKeys/domino-kobo` です（`APK_KEYS` で変えられます）。
鍵をなくすと、入れてあるアプリを新しい版にできません。違う鍵で作った前の版が入っているスマホでは、消してから入れます（保存も消えます）。

試験の使い方は `開発メモ.md` にあります。`test/saves.mjs` には、前の版（0.1 と 0.2）の APK の中身も要ります（入っていません）。

## 分かっていること

- 3 列以上が近くで重なると、まれに倒れ残ります
