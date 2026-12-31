# Android apps

Every tab of the site as its own Android app, with its own icon, for Android 8 and up. Each one is a small WebView around the live site, so a change to the site shows up in the apps without a new install.

| App | Download |
| --- | --- |
| Mindmap | [mindmap.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/mindmap.apk) |
| Draft Board | [draftboard.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/draftboard.apk) |
| Endless Way | [endlessway.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/endlessway.apk) |
| Amber Heart | [amberheart.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/amberheart.apk) |
| YOASOBI | [yoasobi.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/yoasobi.apk) |
| Fib Lab | [fiblab.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/fiblab.apk) |
| Calendar | [calendar.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/calendar.apk) |
| Today | [today.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/today.apk) |
| Warships | [warships.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/warships.apk) |
| Sakura Sekai | [sakurasekai.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/sakurasekai.apk) |
| Anime Guess | [animeguess.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/animeguess.apk) |
| 飲み会の台詞 | [nomikaiserifu.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/nomikaiserifu.apk) |
| Boat Lanes | [boatlanes.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/boatlanes.apk) |
| Square Cup | [squarecup.apk](https://github.com/kazeita/ai_mindmap/releases/download/android/squarecup.apk) |

Open a link on the phone, then open the downloaded file. The first time, Android asks to allow installs from your browser. The links work once the "Android apps" workflow has run on `main`.

## Good to know

- The apps need the internet.
- Progress is kept per app and is separate from the browser's: scores made on the website don't carry over. Draft Board can move groups with its export and import.
- Best scores are kept. A run you leave unfinished waits for you, but Android can close an app that sits in the background for long, and then the run is gone.
- Links to other sites open in the browser. Files the apps make (a calendar, a Draft Board backup) go through Android's save dialog.

## Changing things

- **Add an app:** add a line to [`apps.json`](apps.json) and an icon at `app/src/<key>/res/drawable/ic_app.xml` (keep it inside the middle 66 of the 108 units). `npm test` fails if a tab has no app.
- **Don't change a `key`** after people have installed the app: Android would see it as a different app.
- **Build:** `gradle -p android assembleRelease` with the Android SDK installed, or let [the workflow](../.github/workflows/android.yml) do it. Pull requests get the APKs as a download on the run; `main` publishes them to the links above.
- **Check:** the workflow also opens every app on an Android emulator ([`try-apps.sh`](try-apps.sh)) and keeps the screenshots on the run.
- **In-app mode:** the apps add `PromesApp/` to the user agent, and the site hides its tab bar when it sees it ([`src/in-app.js`](../src/in-app.js)).
- **Signing:** `sideload.keystore` is in the repository so that every build can update the last one. It proves nothing about who built an APK, so only install files from the links above. Going on the Play Store would need a private key.
