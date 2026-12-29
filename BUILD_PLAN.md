# Nepsis — Complete Self-Contained Build Plan

This guide is written so you can maintain, extend, and release **Nepsis** completely on your own, even if you are new to React Native and Expo and mainly know Java and Angular.

---

## 1. Quick Mental Model (Coming from Java & Angular)

If you know Angular and TypeScript, Expo + React Native will feel familiar once you map a few concepts:

| Angular / Web | Expo / React Native in Nepsis |
| :--- | :--- |
| Angular Router (`app.routes.ts`) | **Expo Router** (file-based routing in `app/`) |
| `@Injectable()` Service + Signals | **React Context** (`src/context/AppContext.tsx`) + `useState` / `useEffect` |
| `<div>`, `<p>`, `<button>` | `<View>`, `<Text>`, `<Pressable>` |
| CSS stylesheet | `StyleSheet.create({ ... })` (flexbox by default, `flexDirection: 'column'`) |
| `localStorage` | `AsyncStorage` (`src/storage/userStore.ts`) |
| Backend REST API | Local **SQLite database** (`assets/db/nepsis.db`) bundled directly inside the app |

---

## 2. Local Setup (From Scratch on Your Computer)

1. Install **Node.js 20+** (LTS) and **Python 3.10+** (only needed to rebuild the content DB).
2. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/shalinchristian/Nepsis.git
   cd Nepsis
   npm install
   ```
3. Verify tests and TypeScript:
   ```bash
   npm test
   npm run typecheck
   ```
4. Run the app:
   - **In your browser**: `npm run web`
   - **On your Android phone**: Install **Expo Go** from Google Play, run `npm start`, and scan the QR code.

---

## 3. Folder Structure

```text
Nepsis/
├── app/                          # Expo Router screens (each file is a route)
│   ├── _layout.tsx               # Loads fonts, SafeAreaProvider, AppProvider, Stack
│   ├── search.tsx                # Full-text Bible search modal
│   ├── prayer/[id].tsx           # Dedicated prayer reader with read-aloud
│   └── (tabs)/                   # Bottom tab navigator
│       ├── _layout.tsx           # 5 tabs: Today, Bible, Prayers, Calendar, More
│       ├── index.tsx             # Today screen
│       ├── bible.tsx             # Bible reader screen
│       ├── prayers.tsx           # Prayer categories & daily prayer rule checklist
│       ├── calendar.tsx          # Month view calendar with fasting/feast details
│       └── more.tsx              # Settings, reminders, bookmarks, notes, DB stats
├── src/
│   ├── calendar/
│   │   ├── orthodoxCalendar.ts   # Pure-TS Pascha computus, Old/New Cal, fasts
│   │   └── __tests__/
│   │       └── orthodoxCalendar.test.ts
│   ├── components/
│   │   ├── BookChapterPickerModal.tsx
│   │   ├── FastingBadge.tsx
│   │   ├── VerseSheetModal.tsx   # Verse actions + St. John Chrysostom sheet
│   │   ├── CommentaryCard.tsx    # One homily, with preview and context note
│   │   └── VerseText.tsx         # Verse text with lettered sub-verse markers
│   ├── context/
│   │   └── AppContext.tsx        # Global state (theme, settings, bookmarks, notes, rule)
│   ├── db/
│   │   ├── contentRepository.ts  # ALL content SQL; change here to adopt schema v2
│   │   └── bookCodes.ts          # Stable book codes (GEN, PSA, MAT…) for user data
│   │   ├── types.ts              # TypeScript interfaces for all SQLite tables
│   │   ├── database.ts           # Public DB entrypoint
│   │   ├── driver.ts             # TypeScript type bridge
│   │   ├── driver.native.ts      # expo-sqlite implementation (Android / iOS)
│   │   └── driver.web.ts         # sql.js WASM implementation (Web / PWA)
│   ├── services/
│   │   ├── notifications.ts      # Local daily prayer reminders (expo-notifications)
│   │   └── speech.ts             # Text-to-speech read-aloud (expo-speech)
│   ├── storage/
│   │   └── userStore.ts          # AsyncStorage persistence for personal data
│   ├── theme/
│   │   └── tokens.ts             # Light (Parchment) & Dark (Obsidian) palettes + fonts
│   └── utils/
│       └── psalmNumbering.ts     # Septuagint (LXX) <-> Hebrew/KJV Psalm mapping
├── assets/db/nepsis.db           # Bundled SQLite database for Android & iOS
├── public/
│   ├── nepsis.db                 # Identical SQLite database for Web / PWA
│   └── sql-wasm.wasm             # SQLite WebAssembly runtime for Web / PWA
├── scripts/
│   ├── build_db.py               # Rebuilds nepsis.db from public-domain sources
│   └── swap-db.js                # One-command DB swapper (assets/db + public)
├── docs/
│   ├── CONTENT.md                # Content sources, licenses, rebuild steps
│   ├── RELEASE.md                # Free release steps (APK, F-Droid, PWA)
│   └── screenshots/              # Phone screenshots shown in README.md
├── app.json                      # Expo app config, package IDs, plugins
├── metro.config.js               # Registers .db and .wasm as bundleable assets
└── package.json
```

---

## 4. Database Schema & Swapping Content

Nepsis reads a single read-only SQLite file (`nepsis.db`). User data (bookmarks, highlights, notes, settings, prayer rule) is stored separately in `AsyncStorage`, so swapping or updating `nepsis.db` never erases your personal data.

### Schema

```sql
books(id INTEGER PK, testament 'OT'|'NT', name, abbr, ord, chapters)
verses(book_id, chapter, verse, text)
verses_fts  -- FTS5 virtual table: content='verses', content_rowid='rowid'
commentary(id, book_id, chapter, verse_start, verse_end, father, work, text)
prayers(id, category 'morning'|'evening'|'meals'|'general'|'communion', ord, title, text, source)
fixed_feasts(month, day, name, rank 'great'|'major'|'minor')  -- church calendar dates
saints(month, day, name)                                     -- church calendar dates
```

### Content Database and Updates

The full content database (79 books, 36,260 verses) is bundled. To replace it:

```bash
npm run swap:db -- /path/to/nepsis.db
```

This checks the required tables and copies the file to `assets/db/nepsis.db` (native) and `public/nepsis.db` (web).

**Native updates:** on launch, `src/db/driver.native.ts` reads the content version of the bundled file. If the database has a `meta(schema_version, content_version)` table, that value is used; otherwise `FALLBACK_CONTENT_VERSION` in `src/db/contentRepository.ts` is used. If it differs from the version recorded next to the installed copy, the bundled file is copied again. If you ship new content without a `meta` table, bump `FALLBACK_CONTENT_VERSION`.

**User data** (bookmarks, highlights, notes, prayer rule, reading position, settings) is stored in AsyncStorage, never in `nepsis.db`. Verses are keyed by stable book code such as `JHN:1:1`, so renumbered book ids in a new database do not break saved data.

**Schema v2:** all content queries are in `src/db/contentRepository.ts`. It detects optional v2 features at runtime: `books.code`, `verses.suffix`, the v2 commentary columns (`start_chapter`, `start_verse`, `end_chapter`, `end_verse`, `homily`, shown as "Homily begins at …"), and `verified` on saints and fixed feasts (unverified rows hidden). When v2 splits Ezra and Nehemiah, a saved `EZR_NEH` position is mapped by chapter.

**Web search:** the sql.js build has no FTS5, so web search uses `LIKE`. The web build does not need COOP/COEP headers.

Sources and licenses: [docs/CONTENT.md](docs/CONTENT.md).

### Septuagint (LXX) Psalm Numbering

Brenton's Septuagint follows Orthodox/LXX Psalm numbering, which differs from Hebrew/KJV numbering for Psalms 9–147 (for example, LXX Psalm 50 is Hebrew/KJV Psalm 51; LXX Psalm 22 is Hebrew/KJV Psalm 23). `src/utils/psalmNumbering.ts` automatically displays both numbers in the Bible header, chapter picker, search results, and bookmarks (e.g. `Psalm 50 (Heb. 51)`).

---

## 5. How the Orthodox Calendar Math Works

All liturgical dates are computed offline in `src/calendar/orthodoxCalendar.ts` with zero API calls:

1. **Julian Computus for Pascha** (`computePaschaJulian(year)`):
   Uses Meeus's Julian Easter algorithm to compute Pascha's month and day in the Julian calendar.
2. **Julian ↔ Gregorian Conversion** (`julianToGregorian` / `gregorianToJulian`):
   Uses exact Julian Day Numbers (JDN), so it stays accurate across all centuries (currently a 13-day difference in 1900–2099).
3. **Old vs. New Calendar**:
   - **Moveable cycle** (Great Lent, Holy Week, Pascha, Ascension, Pentecost, Apostles' Fast start): Identical for both Old and New Calendar, anchored to Pascha.
   - **Fixed cycle** (Nativity, Theophany, Dormition, fixed feasts, and saints):
     - *Revised Julian (New Calendar)* uses the civil Gregorian month/day directly (matches Gregorian until 2800 AD).
     - *Julian (Old Calendar)* converts the civil date to its Julian church date (civil date minus 13 days).
4. **Fasting Priority Order** (`getLiturgicalDay`):
   Fast-free weeks (Bright Week, Trinity Week, Publican & Pharisee, Svyatki) → Cheesefare Week → Great Lent & Holy Week → Dormition Fast → Nativity Fast → Apostles' Fast → One-day strict fasts (Jan 5, Aug 29, Sep 14) → Weekly Wednesday & Friday fasts.

Run `npm test` after any calendar change to verify all 22 unit tests across Pascha 2020–2030 and every fasting season.

---

## 6. Releasing Nepsis for Free (Zero Cost)

Full steps are in [docs/RELEASE.md](docs/RELEASE.md). Summary:

### Option A: Free Android APK — Local Build (Recommended for Zero Cost)

Because this Linux box did not have a JDK or Android SDK installed, no APK was compiled here. On your own PC (Windows, macOS, or Linux):

1. Install **Android Studio** (includes Android SDK + OpenJDK 17).
2. Set `ANDROID_HOME` and add `platform-tools` to your `PATH`.
3. Generate the native Android project and build the APK:
   ```bash
   npx expo prebuild --platform android
   cd android
   ./gradlew assembleDebug       # Debug APK (for testing)
   # or for a signed release APK:
   ./gradlew assembleRelease
   ```
4. Your APK will be at:
   - Debug: `android/app/build/outputs/apk/debug/app-debug.apk`
   - Release: `android/app/build/outputs/apk/release/app-release.apk`
5. Upload the APK to **GitHub Releases** on `shalinchristian/Nepsis` so anyone can download and install it free.

### Option B: Free Android APK — Expo EAS Cloud Build (No Android Studio Needed)

Expo's free tier includes cloud Android builds (check current monthly limits on expo.dev):

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android --profile preview
```

When it finishes, Expo gives you a direct link to download the `.apk`.

### Option C: F-Droid (Free Open-Source Android Store)

1. Keep the repository public under an OSI-approved license (e.g. MIT or GPL-3.0) with no proprietary SDKs or analytics (Nepsis has none).
2. Follow the F-Droid submission guide at `https://f-droid.org/docs/Submitting_to_F-Droid_Quick_Start_Guide/`.

### Option D: Free Web App / PWA (for iPhone & Desktop Users)

To let iPhone users install Nepsis on their home screen without paying Apple's fee:

```bash
npx expo export --platform web
```

Deploy the generated `dist/` folder for free to **GitHub Pages**, **Cloudflare Pages**, or **Netlify**. On iPhone Safari, users tap **Share → Add to Home Screen**.

### Paid App Store Fees (Optional, Later)

- **Google Play Store**: $25 one-time developer registration fee (requires an `.aab` built via `./gradlew bundleRelease` or `eas build --platform android --profile production`).
- **Apple App Store**: $99/year Apple Developer Program membership (requires a Mac or EAS Build for iOS).

---

## 7. Feature Roadmap & Later Work

### Immediate Next Steps (v1 Polish)
1. Adopt content database schema v2 when it is ready (see section 4).
3. Replace default Expo template icons in `assets/` with a custom minimalist Nepsis app icon and splash screen.
4. Build and test the Android APK on a real phone (verify `expo-sqlite`, `expo-speech`, and `expo-notifications`).

### Later Features (v2 — Intentionally Excluded from v1)
- **Offline Parish Finder**: Download OpenStreetMap places of worship tagged `denomination=orthodox` as a compressed JSON/SQLite bundle hosted on GitHub Releases, so it works offline with zero API cost.
- **Downloadable commentary packs**: Keep the base APK small by hosting more commentary on GitHub Releases and downloading it on demand.
- **Audio Prayers**: Add verified public-domain or self-recorded prayer audio files (or keep on-device TTS for zero hosting cost).
- **Optional Accounts / Cloud Sync**: Only if users later want cross-device sync for notes and bookmarks (e.g. Supabase free tier).
- **AI Q&A**: Excluded from v1 because every query costs money and requires a server; only revisit if funded or using on-device local models.
