# Releasing Nepsis for free

Nepsis is an Expo + TypeScript app. This file shows how to release it without paying anything.

Short version: give people an Android APK directly, try to get it on F-Droid, and put the web version online as a PWA. The app stores cost money: the Apple Developer Program is $99 per year, and Google Play charges a one-time $25 fee. So a zero-cost release means APK + F-Droid + PWA, not the App Store or Google Play.

The commands below assume you are in the app folder (the Expo project).

## 1. The content database

`nepsis.db` (about 22.5 MB, about 8 MB gzipped) is already bundled:

- `assets/db/nepsis.db` for Android and iOS. On launch the app copies it into the SQLite folder, and copies it again whenever the bundled content version changes. The version comes from the `meta(schema_version, content_version)` table if the database has one, otherwise from `FALLBACK_CONTENT_VERSION` in `src/db/contentRepository.ts`. If you ship new content without a `meta` table, bump that constant.
- `public/nepsis.db` for web. The browser loads it fresh on each visit.

To replace it: `npm run swap:db -- /path/to/nepsis.db`. It checks the required tables and copies the file to both places.

Bookmarks, highlights, notes, the prayer rule, and settings are stored separately in AsyncStorage, keyed by stable book code (such as `JHN`), so replacing the content database never erases them.

## 2. Android APK with local Gradle (free)

You need Node, a JDK (17 is the usual choice for current Expo), and the Android SDK (Android Studio installs it). Set `ANDROID_HOME`.

1. Make the native Android project:

   ```
   npx expo prebuild --platform android
   ```

2. Make a signing key once. Keep it safe. If you lose it, you cannot update the app for people who installed it.

   ```
   keytool -genkeypair -v -keystore nepsis-release.keystore -alias nepsis \
     -keyalg RSA -keysize 2048 -validity 10000
   ```

3. Keep the keystore and passwords out of Git. Add to `.gitignore`:

   ```
   *.keystore
   *.jks
   keystore.properties
   ```

   Put the passwords in `~/.gradle/gradle.properties` (outside the repo):

   ```
   NEPSIS_STORE_FILE=/full/path/to/nepsis-release.keystore
   NEPSIS_STORE_PASSWORD=...
   NEPSIS_KEY_ALIAS=nepsis
   NEPSIS_KEY_PASSWORD=...
   ```

4. In `android/app/build.gradle`, add a release signing config that reads those properties, and use it for `buildTypes.release` instead of the debug key. `npx expo prebuild` recreates the `android` folder, so keep this change in a config plugin or redo it after prebuild.

5. Build:

   ```
   cd android
   ./gradlew assembleRelease
   ```

   The APK is at `android/app/build/outputs/apk/release/app-release.apk`.

6. Check the signature:

   ```
   apksigner verify --print-certs android/app/build/outputs/apk/release/app-release.apk
   ```

7. Share the APK (for example as a file on a GitHub Release). Users have to allow installing from that source on their phone.

## 3. Android APK with EAS Build free tier

EAS Build builds in the cloud, so you don't need the Android SDK.

```
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android --profile preview
```

For an APK instead of an AAB, set `"android": { "buildType": "apk" }` in the `preview` profile in `eas.json`.

EAS has a free plan with monthly limits. Check the current limits on https://expo.dev before relying on it. The free tier needs an Expo account.

## 4. F-Droid

F-Droid only accepts free and open source software.

- The app code, and every library it uses, must be FOSS. Check dependencies for proprietary parts. Some Google or analytics libraries are not allowed.
- No tracking, no ads, no non-free network services required.
- The source must be in a public Git repo with a FOSS license.
- Content must be freely licensed too. The texts in `nepsis.db` are public domain, so that is fine. Say so in the app description.

Submission:

1. Build the app yourself first and make sure it works.
2. Fork https://gitlab.com/fdroid/fdroiddata
3. Add `metadata/<applicationId>.yml` with the repo URL, license, description, and a build recipe (for React Native/Expo apps the recipe usually runs the Gradle build). Look at existing Expo apps in fdroiddata for examples.
4. Test the recipe with `fdroid build <applicationId>` if you can run fdroidserver.
5. Open a merge request to fdroiddata and answer the reviewers.

F-Droid builds the app from source on its own servers. Reproducible builds (the F-Droid build matches your APK byte for byte) are preferred but not required. Signing: F-Droid can sign with its own key, or you can ask for reproducible builds with your key.

## Firebase and F-Droid

`expo-notifications` declares `com.google.firebase:firebase-messaging` in its Android `build.gradle` (checked in the installed package, expo-notifications 58.1.12). Firebase is proprietary, so an F-Droid build that includes `expo-notifications` would very likely be rejected, even though Nepsis only uses local scheduled reminders and no push. This was checked from the package files; no Android build was run here.

Options:

1. Remove `expo-notifications` and use local reminders through a FOSS library, or drop reminders for the F-Droid build.
2. Keep `expo-notifications` for the GitHub APK, and make a separate F-Droid build without it.
3. Ask F-Droid reviewers; they decide case by case.

## Sideloaded APKs and Android developer verification

Google has announced Android developer verification, which would require developers to verify their identity for apps installed on certified Android devices, and it has been reported as expanding to more countries during 2027. If it applies where users are, installing a sideloaded APK or an F-Droid build from an unverified developer could become harder. The details and timeline may change, so check Google's current announcement before relying on direct APK downloads. The web app is not affected.

## 5. Web / PWA on GitHub Pages or Netlify (free)

The web build uses sql.js (SQLite compiled to WebAssembly). It does not use shared memory, so the site does **not** need the COOP/COEP headers (`Cross-Origin-Opener-Policy` / `Cross-Origin-Embedder-Policy`). Any static host works.

The sql.js build does not include FTS5 (`no such module: fts5`), so web search falls back to a substring `LIKE` search. It returns results in well under a second on the full Bible. Android and iOS use FTS5 through expo-sqlite.


1. Make sure `app.json` has web settings, and add a PWA manifest and icons if you want "install" support. expo-sqlite on web needs extra setup (wasm and headers), so check the expo-sqlite docs for web. If SQLite on web is too hard, the web version could load the data another way, but that is a choice for the app side.

2. Export:

   ```
   npx expo export --platform web
   ```

   The static site is in `dist/`.

3. GitHub Pages:

   - If the site is at `https://<user>.github.io/<repo>/`, set `"experiments": { "baseUrl": "/<repo>" }` in `app.json` so paths work.
   - Copy `dist/index.html` to `dist/404.html` so deep links work on GitHub Pages.
   - Push the `dist` folder to the `gh-pages` branch, for example with the `gh-pages` npm package, or use a GitHub Actions workflow that deploys Pages.
   - In the repo settings, set Pages to use that branch.

4. Netlify free tier:

   - Either drag the `dist` folder into Netlify Drop, or connect the repo with build command `npx expo export --platform web` and publish directory `dist`.
   - For client-side routing add `dist/_redirects` with:

     ```
     /*  /index.html  200
     ```

## Checklist before a release

- `nepsis.db` is bundled and opens offline.
- Keystore is backed up and not in Git.
- Version number (`version` and Android `versionCode`) is increased.
- Test the APK on a real phone: Bible reading, search, prayers, calendar.
