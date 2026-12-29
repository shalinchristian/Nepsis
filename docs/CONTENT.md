# Nepsis content database

This file explains what is inside `nepsis.db`, where it came from, and how to rebuild it.

The app bundles this database as `assets/db/nepsis.db` (Android/iOS) and `public/nepsis.db` (web), about 22.5 MB.
The build script is `scripts/build_db.py`. To rebuild, download the raw sources into a `sources/` folder next to `scripts/` (not committed, about 14 MB). `sources/SOURCES.txt` lists every URL.

## What is in the database

| table | rows | what it is |
|---|---|---|
| books | 79 | 52 Old Testament books (Brenton) + 27 New Testament books (WEB) |
| verses | 36,260 | every verse of those books |
| verses_fts | 36,260 | FTS5 search index on verse text |
| commentary | 558 | St. John Chrysostom, from Schaff's NPNF Series 1 |
| prayers | 25 | public-domain prayers |
| fixed_feasts | 54 | feasts with a fixed church-calendar date |
| saints | 375 | saint names for every day of the year |

Schema (same as agreed):

- `books(id INTEGER PRIMARY KEY, testament TEXT CHECK in ('OT','NT'), name TEXT, abbr TEXT, ord INTEGER, chapters INTEGER)`
- `verses(book_id, chapter, verse, text)` plus index `idx_verses_ref` on `(book_id, chapter, verse)`. It is a normal rowid table, so `verses_fts` can use `content_rowid=rowid`.
- `verses_fts`: FTS5, `content='verses'`, `content_rowid=rowid`, filled with the `'rebuild'` command.
- `commentary(id INTEGER PRIMARY KEY, book_id, chapter, verse_start, verse_end, father, work, text)`. There is also an extra index `idx_commentary_ref` on `(book_id, chapter, verse_start)`, which does not change the columns.
- `prayers(id INTEGER PRIMARY KEY, category CHECK in ('morning','evening','meals','general','communion'), ord, title, text, source)`
- `fixed_feasts(month, day, name, rank CHECK in ('great','major','minor'))`
- `saints(month, day, name)`

## Sources and licenses

### Old Testament: Brenton's Septuagint

- Sir Lancelot Brenton, English translation of the Septuagint, published 1851.
- Download: https://ebible.org/Scriptures/eng-Brenton_vpl.zip (verse-per-line text). The USFM version was also downloaded for checking.
- License: public domain. The eBible copyright page says "Published in 1851, and now in the Public Domain."
- All the deuterocanonical books in Brenton are included: 1 Esdras, Tobit, Judith, Greek Esther, Wisdom, Sirach, Baruch, Epistle of Jeremiah, Susanna, Bel and the Dragon, 1-3 Maccabees, Prayer of Manasses, and 4 Maccabees.

Book order follows a common Orthodox Old Testament order: Law, histories, 1 Esdras, Ezra-Nehemiah, Esther, Judith, Tobit, Maccabees, Psalms, wisdom books, minor prophets, major prophets with Baruch, Lamentations and the Epistle of Jeremiah, Daniel with Susanna and Bel, then Prayer of Manasses and 4 Maccabees.

Book names: the four books of Kingdoms are named "1 Kingdoms (1 Samuel)", "2 Kingdoms (2 Samuel)", "3 Kingdoms (1 Kings)", "4 Kingdoms (2 Kings)".

**Ezra and Nehemiah:** Brenton prints them as one book, "Ezra and Nehemiah" (2 Esdras). It is kept as one book here. Chapters 1-10 are Ezra and chapters 11-23 are Nehemiah (Nehemiah chapter 1 = chapter 11 in this book).

**Lettered verses:** Brenton has 315 sub-verses with letters, like `GEN 31:50a` or the Greek additions in Esther (`1:1b`, `1:1c` ...). The `verse` column is an INTEGER, so these could not be separate rows. They are kept inside the verse with the same number, with the letter shown in brackets, for example: `... God [is] witness between me and thee. (50a) And Laban said to Jacob, ...`. Sirach 6:2a and 6:2b have no plain 6:2, so they become verse 2 together. No text was dropped.

**Empty verses in the source:** six verses are empty in the source files and stay empty here, so the verse numbers still line up:
- Proverbs 30:1 (Brenton moves the content of chapter 30 into chapter 24 and says so in a note)
- Luke 17:36, Acts 8:37, Acts 15:34, Acts 24:7 (verses left out by the critical text WEB follows)
- Romans 16:25 in the WEB file is empty; WEB puts the doxology at 16:25-27 in some editions, but in this file the text is at 14:24-26. Worth checking in the reader if Romans 16 looks short.

### Psalm numbering

Brenton follows the Greek (Septuagint) numbering, and it is kept as it is. Differences from the Hebrew/English numbering:

- Psalms 1-8 and 148-150 are the same.
- LXX Psalm 9 = Hebrew 9 + 10. So from LXX Psalm 10 to LXX Psalm 147, the LXX number is one less than the Hebrew number. Example: "The Lord is my shepherd" is Psalm 22 in this database (Psalm 23 in most English Bibles).
- LXX Psalm 113 = Hebrew 114 + 115.
- LXX Psalm 114 and 115 = Hebrew 116.
- LXX Psalm 146 and 147 = Hebrew 147.
- LXX Psalm 151 is included (it is not in the Hebrew Bible).

If the app wants to show both numbers, it can convert them, but the stored numbers are LXX.

### New Testament: World English Bible

- Download: https://ebible.org/Scriptures/eng-web_vpl.zip
- License: public domain. The WEB notice says it is dedicated to the public domain. Only the name "World English Bible" is a trademark, so don't rename a changed text as WEB. The text here is unchanged.
- Only the 27 NT books are used.

### Commentary: St. John Chrysostom (NPNF Series 1)

- Philip Schaff (ed.), Nicene and Post-Nicene Fathers, Series 1, volumes 10-14. Plain text from CCEL.
- Volumes: NPNF1-10 (Matthew), NPNF1-11 (Acts and Romans), NPNF1-12 (1 and 2 Corinthians), NPNF1-13 (Galatians, Ephesians, Philippians, Colossians, 1-2 Thessalonians, 1-2 Timothy, Titus, Philemon), NPNF1-14 (John and Hebrews).
- URLs: https://www.ccel.org/ccel/s/schaff/npnf110/cache/npnf110.txt (and the same for npnf111 ... npnf114).
- License: every file header says "Rights: Public Domain". These translations were printed 1886-1890.
- ccel.org returned a 403 bot-check page for some downloads, so volumes 11-14 were taken from Wayback Machine copies of the same CCEL files.

How the mapping works:

- Each homily has a heading with the verse it starts from, like "Matt. V. 17." or "Ephesians iv. 25-27".
- A homily is mapped from its starting verse up to the verse just before the next homily on the same book starts. So the ranges cover the whole book without gaps, but a range is "the part of the book this homily starts on", not an exact list of verses Chrysostom explains.
- If a range goes over a chapter end, it is split into one row per chapter, because the table has only one `chapter` column. That is why there are 558 rows for 476 homilies/chapters.
- Galatians is a running commentary by chapter, not numbered homilies. Each chapter of it is one row covering the whole chapter.
- The `work` column looks like `Homilies on Matthew (NPNF1-10), Homily XV`.
- The text is the homily text from the file. Footnote blocks and footnote markers like [72] were removed. Section numbers like [1.] were kept. The heading lines are kept at the start of the text.

Fixes made to headings (checked against the quoted verse):

- Matthew Homily VIII: heading says "Matt. II. 2." but the quote is Matthew 2:11. Mapped to 2:11.
- Matthew Homily XXXVII: heading says "Matt. X. 7" but the quote is Matthew 11:7. Mapped to 11:7.
- Matthew Homily LXXIV: heading is only the quoted verse, which is Matthew 23:29.
- Romans Homily XVIII: heading is only the quoted verse, which is Romans 10:14.
- John Homily LXXI: heading says only "John xiii". The quote is John 13:12.

Left out:

- Matthew Homily I (introduction, no verse heading).
- John Homily I (Preface, no verse heading).
- 2 Thessalonians Homily I (Argument, no verse heading).

Known gaps:

- In the CCEL Matthew file the headings for Homilies LIII, LIV, LVIII and LXXIX are missing, but their text is there. That text stays inside the homily before it (LII, LVII and LXXVIII), so no text is lost, but those homilies are not separate rows.
- No commentary for Mark, Luke, the Catholic epistles, Revelation, or any Old Testament book.
- Chrysostom quotes Scripture in an older English translation, which is not the same wording as WEB.

Coverage (verses that fall inside at least one commentary row):

| book | homilies/chapters | rows | verses covered |
|---|---|---|---|
| Matthew | 85 | 97 | all 1,071 |
| John | 87 | 100 | all 879 |
| Acts | 55 | 73 | all 1,007 |
| Romans | 32 | 41 | all 434 |
| 1 Corinthians | 44 | 49 | all 437 |
| 2 Corinthians | 30 | 33 | all 257 |
| Galatians | 6 | 6 | all 149 |
| Ephesians | 24 | 26 | all 155 |
| Philippians | 15 | 16 | all 104 |
| Colossians | 12 | 15 | all 95 |
| 1 Thessalonians | 11 | 13 | all 89 |
| 2 Thessalonians | 4 | 6 | all 47 |
| 1 Timothy | 18 | 20 | all 113 |
| 2 Timothy | 10 | 11 | all 83 |
| Titus | 6 | 8 | all 46 |
| Philemon | 3 | 3 | all 25 |
| Hebrews | 34 | 41 | all 303 |

### Prayers

Sources:

- Isabel F. Hapgood, *Service Book of the Holy Orthodox-Catholic Apostolic (Greco-Russian) Church*, Boston/New York: Houghton Mifflin, 1906. Published in the US in 1906, so public domain. Scan text: https://archive.org/download/cu31924029363128/cu31924029363128_djvu.txt
- Apostolic Constitutions, in *Ante-Nicene Fathers* vol. 7 (CCEL, public domain). https://www.ccel.org/ccel/s/schaff/anf07/cache/anf07.txt
- Brenton's Septuagint for the meal psalm verses.

Prayers in the table:

| category | prayers |
|---|---|
| morning | Opening Prayers (Usual Beginning); Morning Thanksgiving (Apostolic Constitutions VIII, 38) |
| evening | Opening Prayers (Usual Beginning); Prayer to the Most Holy Theotokos (Paul the Monk); Prayer Before Sleep (Antiochus the Monk); Prayer of St. Ioannikios; Evening Thanksgiving (Apostolic Constitutions VIII, 37) |
| general | O Heavenly King; Trisagion Prayers; The Lord's Prayer; O Come, Let Us Worship; Prayer of St. Ephraim the Syrian |
| communion | Before communion: prayers of St. Basil, St. John Chrysostom, Simeon Metaphrastes, Simeon the New Theologian, St. John of Damascus, and "I believe, O Lord". After communion: thanksgiving, St. Basil, Simeon Metaphrastes, "May thy holy Body", and prayer to the Theotokos |
| meals | Prayer at Dinner (Apostolic Constitutions VII, 49); Before a Meal (Psalm 144:15-16 LXX, Brenton) |

The `source` column has the book and section for each prayer.

The Hapgood file is an OCR scan. These scan mistakes were fixed: "humUity" -> "humility", "EstabHsh" -> "Establish", "goqd" -> "good", "Holy_Spirit" -> "Holy Spirit", ".-"" -> "?"", "mercy's- sake" -> "mercy's sake", "{Thrice.)" -> "(Thrice.)". Rubrics like "(Reverence)" were removed from St. Ephraim's prayer, and page headers were removed. Words broken with a hyphen at the end of a line were joined again.

Not included:

- The Jesus Prayer. I could not find it in a public-domain source I could check, so it was left out.
- A separate prayer after meals. None was found in the public-domain sources used.
- The daily morning prayers from the Horologion (the morning collects). The 1851 book "Private devotions as enjoined by the holy Eastern church" has them, but its OCR is poor and its preface says the translator replaced prayers to the saints and the Theotokos. So it was not used.
- "Prayers of the Early Church" (Potts) on Gutenberg has a 1953 copyright notice, so it was not used.

### Fixed feasts

54 feasts with fixed dates, using church-calendar (Julian) dates. For example the Nativity is 12/25, which is 7 January on the civil calendar for churches that use the Julian calendar.

- great (9): Nativity of the Theotokos 9/8, Exaltation of the Cross 9/14, Entry of the Theotokos 11/21, Nativity 12/25, Theophany 1/6, Meeting of the Lord 2/2, Annunciation 3/25, Transfiguration 8/6, Dormition 8/15.
- major (11): Protection 10/1, Synaxis of the Archangels 11/8, Apostle Andrew 11/30, St. Nicholas 12/6, Circumcision and St. Basil 1/1, Three Hierarchs 1/30, St. George 4/23, Nativity of the Forerunner 6/24, Sts. Peter and Paul 6/29, Prophet Elias 7/20, Beheading of the Forerunner 8/29.
- minor (34): forefeasts, synaxes, and other well-known days.

Moveable feasts (Pascha, Palm Sunday, Ascension, Pentecost and so on) are not in this table. The app calculates them.

### Saints

375 names, covering every day of the year (including 29 February). Names and dates only, no lives or hymn texts. Dates are church-calendar (Julian) dates. They were compiled by hand from the common Byzantine calendar. Local calendars sometimes differ on the day or the spelling of a saint.

## Checks done

- `books.chapters` equals the highest chapter in `verses` for every book.
- No duplicate (book, chapter, verse) rows.
- Genesis 1:1: "In the beginning God made the heaven and the earth."
- John 3:16: "For God so loved the world, that he gave his only born Son, that whoever believes in him should not perish, but have eternal life."
- Psalm 22 (LXX): "A Psalm of David. The Lord tends me as a shepherd, and I shall want nothing."
- Every commentary row points to verses that exist, and verse_start <= verse_end.
- FTS search works, for example `only born Son` finds John 3:16.
- `pragma integrity_check` returns ok.
- Building twice gives the same file (same sha256).

## How to rebuild from scratch

You need Python 3 with SQLite that has FTS5 (the normal python3 on this box has it).

1. Make the folders:

   ```
   mkdir -p sources
   cd sources
   ```

2. Download the Bible files and unzip them:

   ```
   curl -sSL -o eng-Brenton_vpl.zip https://ebible.org/Scriptures/eng-Brenton_vpl.zip
   curl -sSL -o eng-web_vpl.zip https://ebible.org/Scriptures/eng-web_vpl.zip
   unzip -oq eng-Brenton_vpl.zip -d brenton_vpl
   unzip -oq eng-web_vpl.zip -d web_vpl
   ```

3. Download the Chrysostom volumes. If ccel.org gives a 403 page, use the Wayback Machine link form shown here:

   ```
   mkdir -p ccel
   curl -sSL -o ccel/npnf110.txt https://www.ccel.org/ccel/s/schaff/npnf110/cache/npnf110.txt
   for v in npnf111 npnf112 npnf113 npnf114; do
     curl -sSL -o ccel/$v.txt "https://web.archive.org/web/2024id_/https://www.ccel.org/ccel/s/schaff/$v/cache/$v.txt"
   done
   file ccel/*.txt   # if one says "gzip compressed", run: gzip -dc ccel/npnf113.txt > /tmp/x && mv /tmp/x ccel/npnf113.txt
   ```

   Check that each file ends with the CCEL link list and is not a short 403 page. If a Wayback copy is cut short, look for a bigger snapshot with:
   `curl -sS "https://web.archive.org/cdx/search/cdx?url=ccel.org/ccel/s/schaff/npnf111/cache/npnf111.txt&fl=timestamp,statuscode,length"`

4. Download the prayer sources:

   ```
   mkdir -p prayers
   curl -sSL -o prayers/hapgood1906_cornell_djvu.txt https://archive.org/download/cu31924029363128/cu31924029363128_djvu.txt
   curl -sSL -o prayers/anf07.txt "https://web.archive.org/web/2022id_/https://www.ccel.org/ccel/s/schaff/anf07/cache/anf07.txt"
   file prayers/anf07.txt   # decompress if it is gzip
   ```

5. Build:

   ```
   python3 scripts/build_db.py   # from the repository root
   npm run swap:db -- nepsis.db
   ```

   It prints the three commentary pieces that were left out on purpose and writes `nepsis.db`.

6. Quick check:

   ```
   sqlite3 nepsis.db "select count(*) from verses; select text from verses v join books b on b.id=v.book_id where b.abbr='John' and chapter=3 and verse=16;"
   ```

   If `sqlite3` is not installed, use python3 with the sqlite3 module instead.
