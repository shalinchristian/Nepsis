#!/usr/bin/env python3
"""Build nepsis.db from the raw sources in ../sources.

Run from anywhere:  python3 scripts/build_db.py
Only uses the Python standard library (needs SQLite with FTS5).
"""
import os
import re
import sqlite3
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "sources")
OUT = os.path.join(ROOT, "nepsis.db")

# ---------------------------------------------------------------- books
# (vpl code, name, abbr, testament)
OT_BOOKS = [
    ("GEN", "Genesis", "Gen"), ("EXO", "Exodus", "Exod"), ("LEV", "Leviticus", "Lev"),
    ("NUM", "Numbers", "Num"), ("DEU", "Deuteronomy", "Deut"), ("JOS", "Joshua", "Josh"),
    ("JDG", "Judges", "Judg"), ("RUT", "Ruth", "Ruth"),
    ("1SA", "1 Kingdoms (1 Samuel)", "1Kgdms"), ("2SA", "2 Kingdoms (2 Samuel)", "2Kgdms"),
    ("1KI", "3 Kingdoms (1 Kings)", "3Kgdms"), ("2KI", "4 Kingdoms (2 Kings)", "4Kgdms"),
    ("1CH", "1 Chronicles", "1Chr"), ("2CH", "2 Chronicles", "2Chr"),
    ("1ES", "1 Esdras", "1Esdr"), ("EZR", "Ezra and Nehemiah (2 Esdras)", "Ezr-Neh"),
    ("EST", "Esther (Greek)", "Esth"), ("JDT", "Judith", "Jdt"), ("TOB", "Tobit", "Tob"),
    ("1MA", "1 Maccabees", "1Macc"), ("2MA", "2 Maccabees", "2Macc"), ("3MA", "3 Maccabees", "3Macc"),
    ("PSA", "Psalms", "Ps"), ("JOB", "Job", "Job"), ("PRO", "Proverbs", "Prov"),
    ("ECC", "Ecclesiastes", "Eccl"), ("SOL", "Song of Songs", "Song"),
    ("WIS", "Wisdom of Solomon", "Wis"), ("SIR", "Sirach", "Sir"),
    ("HOS", "Hosea", "Hos"), ("AMO", "Amos", "Amos"), ("MIC", "Micah", "Mic"),
    ("JOE", "Joel", "Joel"), ("OBA", "Obadiah", "Obad"), ("JON", "Jonah", "Jon"),
    ("NAH", "Nahum", "Nah"), ("HAB", "Habakkuk", "Hab"), ("ZEP", "Zephaniah", "Zeph"),
    ("HAG", "Haggai", "Hag"), ("ZEC", "Zechariah", "Zech"), ("MAL", "Malachi", "Mal"),
    ("ISA", "Isaiah", "Isa"), ("JER", "Jeremiah", "Jer"), ("BAR", "Baruch", "Bar"),
    ("LAM", "Lamentations", "Lam"), ("EPJ", "Epistle of Jeremiah", "EpJer"),
    ("EZE", "Ezekiel", "Ezek"), ("DAN", "Daniel (Greek)", "Dan"),
    ("SUS", "Susanna", "Sus"), ("BEL", "Bel and the Dragon", "Bel"),
    ("MAN", "Prayer of Manasses", "PrMan"), ("4MA", "4 Maccabees", "4Macc"),
]
# codes used in the Brenton VPL file for some books differ
BRENTON_CODE = {"EST": "ESG", "DAN": "DNG", "MAN": "PRM"}

NT_BOOKS = [
    ("MAT", "Matthew", "Matt"), ("MAR", "Mark", "Mark"), ("LUK", "Luke", "Luke"),
    ("JOH", "John", "John"), ("ACT", "Acts", "Acts"), ("ROM", "Romans", "Rom"),
    ("1CO", "1 Corinthians", "1Cor"), ("2CO", "2 Corinthians", "2Cor"),
    ("GAL", "Galatians", "Gal"), ("EPH", "Ephesians", "Eph"), ("PHI", "Philippians", "Phil"),
    ("COL", "Colossians", "Col"), ("1TH", "1 Thessalonians", "1Thess"),
    ("2TH", "2 Thessalonians", "2Thess"), ("1TI", "1 Timothy", "1Tim"),
    ("2TI", "2 Timothy", "2Tim"), ("TIT", "Titus", "Titus"), ("PHM", "Philemon", "Phlm"),
    ("HEB", "Hebrews", "Heb"), ("JAM", "James", "Jas"), ("1PE", "1 Peter", "1Pet"),
    ("2PE", "2 Peter", "2Pet"), ("1JO", "1 John", "1John"), ("2JO", "2 John", "2John"),
    ("3JO", "3 John", "3John"), ("JUD", "Jude", "Jude"), ("REV", "Revelation", "Rev"),
]

VPL_RE = re.compile(r"^(\S+) (\d+):(\d+)([a-z]?) (.*)$")


def read_vpl(path):
    """Return list of (code, chapter, verse, suffix, text) in file order."""
    out = []
    with open(path, encoding="utf-8-sig") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line.strip():
                continue
            m = VPL_RE.match(line)
            if not m:
                raise SystemExit("bad VPL line in %s: %r" % (path, line[:80]))
            code, ch, vs, suf, text = m.groups()
            out.append((code, int(ch), int(vs), suf, text.strip()))
    return out


def merge_lettered(rows):
    """verses.verse is INTEGER, so lettered sub-verses (e.g. 31:50a) are kept
    inside the verse with the same number, marked with their letter, e.g.
    '... (50a) And Laban said ...'. If the base number does not exist
    (Sirach 6:2a, 6:2b) the lettered parts become that verse number."""
    merged = {}   # (ch, vs) -> list of pieces
    order = []
    for ch, vs, suf, text in rows:
        key = (ch, vs)
        if key not in merged:
            merged[key] = []
            order.append(key)
        if suf:
            merged[key].append("(%d%s) %s" % (vs, suf, text))
        else:
            merged[key].append(text)
    result = []
    for key in order:
        result.append((key[0], key[1], " ".join(merged[key])))
    result.sort(key=lambda r: (r[0], r[1]))
    return result


def load_bible():
    brenton = read_vpl(os.path.join(SRC, "brenton_vpl", "eng-Brenton_vpl.txt"))
    web = read_vpl(os.path.join(SRC, "web_vpl", "eng-web_vpl.txt"))
    books = []  # dicts
    verses = []  # (book_id, ch, vs, text)
    bid = 0
    for testament, table, rows in (("OT", OT_BOOKS, brenton), ("NT", NT_BOOKS, web)):
        for ordn, (code, name, abbr) in enumerate(table, start=1):
            src_code = BRENTON_CODE.get(code, code) if testament == "OT" else code
            brows = [(ch, vs, suf, tx) for c, ch, vs, suf, tx in rows if c == src_code]
            if not brows:
                raise SystemExit("no verses for " + src_code)
            bid += 1
            mv = merge_lettered(brows)
            books.append(dict(id=bid, testament=testament, name=name, abbr=abbr,
                              ord=ordn, chapters=max(c for c, _, _ in mv), code=code))
            for ch, vs, tx in mv:
                verses.append((bid, ch, vs, tx))
    return books, verses



# ---------------------------------------------------------------- commentary
ROMAN = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100}


def roman(s):
    s = s.upper()
    n = 0
    for i, c in enumerate(s):
        v = ROMAN[c]
        n += -v if i + 1 < len(s) and ROMAN[s[i + 1]] > v else v
    return n


def clean_homily(lines):
    """Join the lines of one homily into paragraphs, dropping footnote
    blocks and footnote markers like [72]. Section numbers like [1.] stay."""
    paras, cur, in_foot = [], [], False
    for l in lines:
        s = l.strip()
        if "_____" in s:
            continue
        if not s:
            if cur:
                paras.append(" ".join(cur))
                cur = []
            in_foot = False
            continue
        if re.match(r"^\[\d+\]", s):
            if cur:
                paras.append(" ".join(cur))
                cur = []
            in_foot = True
            continue
        if in_foot:
            continue
        cur.append(s)
    if cur:
        paras.append(" ".join(cur))
    text = "\n\n".join(paras)
    text = re.sub(r"\s*\[\d+\](?!\.)", "", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" +([,.;:?!])", r"\1", text)
    return text.strip()


HEAD_RE = re.compile(r"^\s*Homily ([IVXLC]+)\.\s*(\[\d+\])?\s*$")

BOOK_WORDS = [
    ("1 Thessalonians", "1TH"), ("2 Thessalonians", "2TH"), ("1 Timothy", "1TI"),
    ("2 Timothy", "2TI"), ("1 Cor", "1CO"), ("2 Cor", "2CO"), ("Matt", "MAT"),
    ("Acts", "ACT"), ("Rom", "ROM"), ("Ephesians", "EPH"), ("Philippians", "PHI"),
    ("Colossians", "COL"), ("Titus", "TIT"), ("Philemon", "PHM"), ("John", "JOH"),
    ("Hebrews", "HEB"),
]


def parse_ref(head):
    h = head.strip()
    m = re.match(r"^Chapter ([IVXLC]+)\. Verses? (\d+)", h)  # Ephesians
    if m:
        return ("EPH", roman(m.group(1)), int(m.group(2)))
    for word, code in BOOK_WORDS:
        if h.startswith(word):
            rest = h[len(word):].strip().lstrip(".").strip()
            m = re.match(r"^([ivxlcIVXLC]+)\b\.?\s*(\d+)?", rest)
            if not m:
                return None
            return (code, roman(m.group(1)), int(m.group(2)) if m.group(2) else 1)
    return None


def volume_lines(fname):
    with open(os.path.join(SRC, "ccel", fname), encoding="utf-8") as f:
        lines = f.read().splitlines()
    end = next(i for i, l in enumerate(lines) if re.match(r"^\s*INDEX", l))
    return lines[:end]


def is_homily_head(l):
    return bool(HEAD_RE.match(l)) and not l.strip().endswith("--R.]")


def load_commentary():
    """Return list of dicts with book code, start (ch, vs), work label, text.
    Each unit is one homily (or one Galatians chapter)."""
    units = []
    skipped = []

    def add_homilies(fname, work, book_for_index):
        lines = volume_lines(fname)
        starts = [i for i, l in enumerate(lines) if is_homily_head(l)]
        for k, i in enumerate(starts):
            j = starts[k + 1] if k + 1 < len(starts) else len(lines)
            num = HEAD_RE.match(lines[i]).group(1)
            body = lines[i + 1:j]
            b = 0
            while b < len(body) and not body[b].strip():
                b += 1
            head = body[b].strip() if b < len(body) else ""
            label = "Homily %s" % num
            book_hint = book_for_index(i)
            ref = parse_ref(head)
            if ref is None:
                if fname == "npnf110.txt" and num == "LXXIV":
                    ref = ("MAT", 23, 29)  # heading is only the quoted verse
                elif fname == "npnf111.txt" and num == "XVIII" and book_hint == "ROM":
                    ref = ("ROM", 10, 14)  # heading is only the quoted verse
                elif head in ("Preface.", "Argument."):
                    skipped.append("%s %s (%s): no verse heading" % (work, label, head))
                    continue
                else:
                    skipped.append("%s %s: heading %r not parsed" % (work, label, head))
                    continue
            if ref[0] != book_hint:
                raise SystemExit("book mismatch %s %s: %r vs %s" % (fname, label, ref, book_hint))
            if fname == "npnf110.txt" and num == "VIII":
                ref = ("MAT", 2, 11)  # heading misprint "Matt. II. 2."; quote is Matt 2:11
            if fname == "npnf110.txt" and num == "XXXVII":
                ref = ("MAT", 11, 7)  # heading misprint "Matt. X. 7"; quote is Matt 11:7
            if fname == "npnf114.txt" and num == "LXXI" and ref[0] == "JOH":
                ref = ("JOH", 13, 12)  # heading says only "John xiii"; quote is 13:12
            units.append(dict(book=ref[0], ch=ref[1], vs=ref[2], work=work, label=label,
                              text=clean_homily(body), order=(fname, i)))

    def restart_after(fname, after_line):
        lines = volume_lines(fname)
        return next(i for i, l in enumerate(lines)
                    if i > after_line and is_homily_head(l) and HEAD_RE.match(l).group(1) == "I")

    add_homilies("npnf110.txt", "Homilies on Matthew (NPNF1-10)", lambda i: "MAT")
    r11 = restart_after("npnf111.txt", 30000)
    add_homilies("npnf111.txt", "Homilies on Acts and Romans (NPNF1-11)",
                 lambda i: "ACT" if i < r11 else "ROM")
    r12 = restart_after("npnf112.txt", 20000)
    add_homilies("npnf112.txt", "Homilies on 1 and 2 Corinthians (NPNF1-12)",
                 lambda i: "1CO" if i < r12 else "2CO")
    # npnf113: the book comes from the heading itself, except Ephesians which
    # uses "Chapter N. Verses ..." and Galatians which is a chapter commentary.
    lines = volume_lines("npnf113.txt")
    starts = [i for i, l in enumerate(lines) if is_homily_head(l)]
    eph_first = starts[0]
    for k, i in enumerate(starts):
        j = starts[k + 1] if k + 1 < len(starts) else len(lines)
        num = HEAD_RE.match(lines[i]).group(1)
        body = lines[i + 1:j]
        b = 0
        while b < len(body) and not body[b].strip():
            b += 1
        head = body[b].strip() if b < len(body) else ""
        ref = parse_ref(head)
        label = "Homily %s" % num
        if ref is None:
            if head == "Argument.":
                skipped.append("NPNF1-13 %s (Argument.): no verse heading" % label)
                continue
            skipped.append("NPNF1-13 %s: heading %r not parsed" % (label, head))
            continue
        units.append(dict(book=ref[0], ch=ref[1], vs=ref[2],
                          work="Homilies on the Epistles of Paul (NPNF1-13)", label=label,
                          text=clean_homily(body), order=("npnf113.txt", i)))
    # Galatians commentary: chapters "Chapter I." ... before the Ephesians homilies
    gal_starts = [i for i, l in enumerate(lines[:eph_first]) if re.match(r"^\s*Chapter [IVXLC]+\.\s*$", l)]
    for k, i in enumerate(gal_starts):
        j = gal_starts[k + 1] if k + 1 < len(gal_starts) else eph_first
        ch = roman(lines[i].strip().split()[1].rstrip("."))
        body = lines[i + 1:j]
        # cut off the Ephesians title page if it is inside the last chapter
        for q, l in enumerate(body):
            if l.strip() == "Homilies of St. John Chrysostom,":
                # title page of the Ephesians homilies: drop it and the separator before it
                while q > 0 and (not body[q - 1].strip() or "_____" in body[q - 1]):
                    q -= 1
                body = body[:q]
                break
        units.append(dict(book="GAL", ch=ch, vs=1, work="Commentary on Galatians (NPNF1-13)",
                          label="Chapter %s" % lines[i].strip().split()[1].rstrip("."),
                          text=clean_homily(body), order=("npnf113.txt", i), whole_chapter=True))

    r14 = restart_after("npnf114.txt", 30000)
    add_homilies("npnf114.txt", "Homilies on John and Hebrews (NPNF1-14)",
                 lambda i: "JOH" if i < r14 else "HEB")
    return units, skipped


def map_commentary(units, book_ids, ch_verses):
    """Turn homily starts into verse ranges. A homily covers from its start
    verse up to the verse before the next homily on the same book starts.
    Ranges that cross chapters are split into one row per chapter."""
    rows = []
    by_book = {}
    for u in units:
        by_book.setdefault(u["book"], []).append(u)
    for book, us in by_book.items():
        bid = book_ids[book]
        chapters = sorted(c for (b, c) in ch_verses if b == bid)
        last_ch = chapters[-1]

        def pos(ch, vs):
            return (ch, vs)

        # sort by start position, keep source order for ties
        us = sorted(us, key=lambda u: (u["ch"], u["vs"], u["order"]))
        for k, u in enumerate(us):
            if u.get("whole_chapter"):
                vs_list = ch_verses[(bid, u["ch"])]
                rows.append((bid, u["ch"], vs_list[0], vs_list[-1], u))
                continue
            start = (u["ch"], u["vs"])
            # next unit that starts strictly after this one
            nxt = None
            for v in us[k + 1:]:
                if (v["ch"], v["vs"]) > start:
                    nxt = (v["ch"], v["vs"])
                    break
            if nxt is None:
                end = (last_ch, ch_verses[(bid, last_ch)][-1])
            else:
                # verse before nxt
                nch, nvs = nxt
                prev_vs = [v for v in ch_verses[(bid, nch)] if v < nvs]
                if prev_vs:
                    end = (nch, prev_vs[-1])
                else:
                    pch = nch - 1
                    end = (pch, ch_verses[(bid, pch)][-1])
            if end < start:
                end = start
            for ch in range(start[0], end[0] + 1):
                vlist = ch_verses[(bid, ch)]
                a = start[1] if ch == start[0] else vlist[0]
                z = end[1] if ch == end[0] else vlist[-1]
                # clamp start verse to existing verses (lettered ones were merged)
                if a not in vlist:
                    later = [v for v in vlist if v >= a]
                    a = later[0] if later else vlist[-1]
                if z not in vlist:
                    earlier = [v for v in vlist if v <= z]
                    z = earlier[-1] if earlier else vlist[0]
                rows.append((bid, ch, a, z, u))
    rows.sort(key=lambda r: (r[0], r[1], r[2], r[5 - 1]["order"]))
    return rows


# ---------------------------------------------------------------- prayers
HAPGOOD = "Isabel F. Hapgood, Service Book of the Holy Orthodox-Catholic Apostolic (Greco-Russian) Church, Boston/New York: Houghton Mifflin, 1906"
ANF07 = "Apostolic Constitutions, Book VII (Roberts-Donaldson translation), Ante-Nicene Fathers vol. 7, Edinburgh: T&T Clark, 1885"
BRENTON = "Brenton's English Septuagint, 1851"


def norm_lines(path):
    with open(path, encoding="utf-8") as f:
        return [re.sub(r"\s+", " ", l).strip() for l in f.read().splitlines()]


def find_line(lines, pattern, start=0):
    rx = re.compile(pattern)
    for i in range(start, len(lines)):
        if rx.search(lines[i]):
            return i
    raise SystemExit("pattern not found: " + pattern)


def join_ocr(lines):
    """Join OCR lines into paragraphs. Blank line = paragraph break.
    Words split with a hyphen at line end are joined again."""
    paras, cur = [], ""
    for l in lines:
        if not l:
            if cur:
                paras.append(cur)
                cur = ""
            continue
        if not cur:
            cur = l
        elif cur.endswith("-") and not cur.endswith("--"):
            cur = cur[:-1] + l
        else:
            cur += " " + l
    if cur:
        paras.append(cur)
    return paras


PAGE_HEAD = re.compile(r"^(\d+ )?(THE |PRAYERS IN PREPARATION|.*\b\d{2,3}$)")


def hapgood_block(lines, start, end, drop=()):
    """Lines start..end inclusive (0-based), dropping page headers/footers."""
    out = []
    for l in lines[start:end + 1]:
        if any(re.search(p, l) for p in drop):
            out.append("")
            continue
        out.append(l)
    return out


def load_prayers(verses_by_ref, book_ids):
    hp = norm_lines(os.path.join(SRC, "prayers", "hapgood1906_cornell_djvu.txt"))
    anf = norm_lines(os.path.join(SRC, "prayers", "anf07.txt"))
    prayers = []

    def add(cat, title, text, source):
        prayers.append(dict(category=cat, title=title, text=text.strip(), source=source))

    # --- opening prayers (the "usual beginning"), from the Third Hour
    t0 = find_line(hp, r"^THE THIRD HOUR\.\*$")
    a = find_line(hp, r"^Amen\. Glory to thee, our God", t0)
    z = find_line(hp, r"^and fall down before the Very Christ", a)
    block = hp[a:z + 2]  # includes the "(Three reverences.)" line
    # split into pieces
    txt = join_ocr(block)
    full = "\n\n".join(txt)
    full = re.sub(r"\(\s*Thrice[^)]*\)", "", full)
    full = re.sub(r"\(Three\s*reverences\.\s*\)", "", full)
    full = re.sub(r"^(Priest|Reader)\.\s*", "", full, flags=re.M)
    full = re.sub(r"[ \t]+", " ", full)
    parts = [p.strip() for p in full.split("\n\n") if p.strip()]
    # expected order: Amen/Glory; O heavenly King; Trisagion; Glory...; O all-holy Trinity;
    # Lord have mercy; Glory...; Our Father; doxology; Reader Amen; Lord have mercy; O come
    opening = "\n\n".join(parts)
    src_hours = HAPGOOD + ", The Third Hour (the usual beginning)"
    for cat in ("morning", "evening"):
        add(cat, "Opening Prayers (Usual Beginning)", opening, src_hours)

    # heavenly king alone, trisagion alone, our father alone, for quick access
    hk = next(p for p in parts if p.startswith("O heavenly King"))
    add("general", "O Heavenly King", hk, src_hours)
    tri = next(p for p in parts if p.startswith("O Holy God"))
    glo = next(p for p in parts if p.startswith("Glory to the Father"))
    holy_tri = next(p for p in parts if p.startswith("O all-holy Trinity"))
    add("general", "Trisagion Prayers", "\n\n".join([tri, glo, holy_tri]), src_hours)
    op = next(i for i, p in enumerate(parts) if p.startswith("Our Father"))
    lord = parts[op]
    if op + 1 < len(parts) and parts[op + 1].startswith("For thine is the kingdom"):
        lord += " " + parts[op + 1]
    add("general", "The Lord's Prayer", lord, src_hours)
    come = next(p for p in parts if p.startswith("O come, let us worship"))
    add("general", "O Come, Let Us Worship", come, src_hours)

    # --- prayer of St Ephraim (First Hour)
    e = find_line(hp, r"^Prayer of St\. Ephraim the Syrian\.")
    e_end = find_line(hp, r"ages of ages\. Amen\.", e)
    eph = " ".join(join_ocr(hp[e + 1:e_end + 1]))
    eph = re.sub(r"\(\s*Reverence\.?\s*\)|\[Reverence\.?\s*\)", "", eph)
    eph = re.sub(r"\s+", " ", eph).strip()
    add("general", "Prayer of St. Ephraim the Syrian", eph, HAPGOOD + ", The First Hour")

    # --- compline prayers (evening)
    c = find_line(hp, r"^THE OFFICE OF GRAND COMPLINE\*?$")
    p1 = find_line(hp, r"^And the Prayer of Supplication to the Most Holy Birth-giver of God", c)
    p1s = p1 + 1
    while not hp[p1s]:
        p1s += 1
    # the attribution continues on next line "of Paul, a Monk..."
    if hp[p1s].startswith("of Paul"):
        p1s += 1
    p1e = find_line(hp, r"ages of ages\. Amen\.", p1s)
    t1 = "\n\n".join(join_ocr(hp[p1s:p1e + 1]))
    add("evening", "Prayer to the Most Holy Theotokos (Paul the Monk)", t1,
        HAPGOOD + ", Grand Compline")

    p2 = find_line(hp, r"^Another Prayer, To our Lord Jesus Christ, by Antiochus", p1e)
    p2s = p2 + 1
    p2e = find_line(hp, r"ages of ages\. Amen\.", p2s)
    t2 = "\n\n".join(join_ocr(hp[p2s:p2e + 1]))
    add("evening", "Prayer Before Sleep (Antiochus the Monk)", t2, HAPGOOD + ", Grand Compline")

    p3 = find_line(hp, r"^Another Prayer\., by St\. loannikius", p2e)
    p3s = p3 + 1
    p3e = find_line(hp, r"^The Father is my hope", p3s)
    t3 = " ".join(join_ocr(hp[p3s:p3e + 1]))
    add("evening", "Prayer of St. Ioannikios", t3, HAPGOOD + ", Grand Compline")

    # --- communion prayers: preparation
    cs = find_line(hp, r"^PRAYERS IN PREPARATION FOR THE HOLY$")
    ce = find_line(hp, r"^APPENDIX A", cs)
    page_hdr = r"PRAYERS\s+IN\s+PREPARATION|^APPENDIX|^\d+\s|\s\d{2,3}$"
    marks = []
    for i in range(cs, ce):
        if re.match(r"^(I|II|III|IV|V|VI)\.$", hp[i]):
            marks.append(i)
    titles = {
        "I": "Prayer of St. Basil the Great",
        "II": "Prayer of St. John Chrysostom",
        "III": "Prayer of Simeon Metaphrastes",
        "IV": "Prayer of Simeon the New Theologian",
        "V": "Prayer of St. John of Damascus",
        "VI": "Prayer Before Communion (I believe, O Lord)",
    }
    for k, i in enumerate(marks):
        j = marks[k + 1] if k + 1 < len(marks) else ce
        num = hp[i].rstrip(".")
        body = hp[i + 1:j]
        # drop subtitle line if it repeats the title ("A Prayer of ...")
        b = 0
        while b < len(body) and not body[b]:
            b += 1
        subtitle = ""
        if b < len(body) and re.match(r"^A Prayer", body[b]):
            subtitle = body[b]
            b += 1
        seg = [x for x in body[b:] if not re.search(r"PRAYERS\s+IN\s+PREPARATION", x)]
        text = "\n\n".join(join_ocr(seg))
        title = titles[num]
        add("communion", title, text, HAPGOOD + ", Prayers in Preparation for the Holy Communion, " + num + ".")

    # --- prayers after communion (end of the Liturgy)
    ps = find_line(hp, r"^the Holy Gifts ; after which he reciteth the Post-Communion Prayers\.")
    labels = [
        (r"^Glory to thee, O God\. [\(\{]Thrice\.\)", "Thanksgiving After Communion"),
        (r"^A Prayer of St\. Basil the Great\.$", "Prayer of St. Basil the Great (After Communion)"),
        (r"^A Prayer of St\. Simeon Metaphrastis\.$", "Prayer of St. Simeon Metaphrastes (After Communion)"),
        (r"^Another Prayer\.$", "Prayer After Communion (May thy holy Body)"),
        (r"^Another Prayer, to the Most Holy Birth-giver of God\.$", "Prayer to the Theotokos After Communion"),
    ]
    idxs = [find_line(hp, pat, ps) for pat, _ in labels]
    end_after = find_line(hp, r"^Lord, now lettest thou thy servant depart", idxs[-1])
    for k, (pat, title) in enumerate(labels):
        s = idxs[k] + (0 if k == 0 else 1)
        e = idxs[k + 1] if k + 1 < len(idxs) else end_after
        seg = [x for x in hp[s:e] if not re.search(r"^\d+ THE DIVINE LITURGY|THE DIVINE LITURGY \d+$", x)]
        text = "\n\n".join(join_ocr(seg))
        add("communion", title, text, HAPGOOD + ", The Divine Liturgy, prayers after Communion")

    # --- meals: Apostolic Constitutions prayer at dinner
    d = find_line(anf, r"^A Prayer at Dinner\.$")
    d_end = find_line(anf, r"Amen\.", d)
    seg = anf[d + 1:d_end + 1]
    text = " ".join(join_ocr(seg))
    text = re.sub(r"^XLIX\.\s*", "", text)
    text = re.sub(r"\s*\[\d+\]", "", text)
    add("meals", "Prayer at Dinner", text, ANF07 + ", Book VII, sec. V, 49")

    # meals: Psalm 144:15-16 (LXX), the verses traditionally read before a meal
    pid = book_ids["PSA"]
    v15 = verses_by_ref[(pid, 144, 15)]
    v16 = verses_by_ref[(pid, 144, 16)]
    add("meals", "Before a Meal (Psalm 144:15-16, LXX)", v15 + " " + v16,
        BRENTON + ", Psalm 144 (145 in Hebrew numbering)")

    # --- morning thanksgiving from Apostolic Constitutions
    m = find_line(anf, r"^The Thanksgiving for the Morning\.$")
    ms = m + 1
    while not anf[ms]:
        ms += 1
    seg = []
    for l in anf[ms:]:
        if not l:
            break
        seg.append(l)
    text = " ".join(join_ocr(seg))
    text = text.split("And let the deacon say")[0].strip()
    text = re.sub(r"^XXXVIII\.\s*", "", text)
    text = re.sub(r"\s*\[\d+\]", "", text)
    add("morning", "Morning Thanksgiving", text, ANF07 + ", Book VIII, 38")

    ev = find_line(anf, r"^The Thanksgiving for the Evening\.$")
    es = ev + 1
    while not anf[es]:
        es += 1
    seg = []
    for l in anf[es:]:
        if not l:
            break
        seg.append(l)
    text = " ".join(join_ocr(seg))
    text = text.split("And let the deacon say")[0].strip()
    text = re.sub(r"^XXXVII\.\s*", "", text)
    text = re.sub(r"\s*\[\d+\]", "", text)
    add("evening", "Evening Thanksgiving", text, ANF07 + ", Book VIII, 37")
    return prayers


# ---------------------------------------------------------------- feasts and saints
# Dates are church-calendar (Julian) dates. Moveable feasts are not listed.
FIXED_FEASTS = [
    (9, 1, "Beginning of the Church Year (Indiction)", "minor"),
    (9, 8, "Nativity of the Theotokos", "great"),
    (9, 9, "Holy and Righteous Ancestors of God, Joachim and Anna", "minor"),
    (9, 13, "Forefeast of the Exaltation of the Cross", "minor"),
    (9, 14, "Exaltation of the Precious and Life-giving Cross", "great"),
    (10, 1, "Protection of the Theotokos", "major"),
    (10, 23, "Holy Apostle James, Brother of the Lord", "minor"),
    (10, 26, "Holy Great Martyr Demetrios the Myrrh-streamer", "minor"),
    (11, 8, "Synaxis of the Archangel Michael and the Bodiless Powers", "major"),
    (11, 13, "St. John Chrysostom", "minor"),
    (11, 14, "Holy Apostle Philip", "minor"),
    (11, 16, "Holy Apostle and Evangelist Matthew", "minor"),
    (11, 21, "Entry of the Theotokos into the Temple", "great"),
    (11, 25, "Holy Great Martyr Catherine", "minor"),
    (11, 30, "Holy Apostle Andrew the First-called", "major"),
    (12, 4, "Holy Great Martyr Barbara", "minor"),
    (12, 5, "St. Sabbas the Sanctified", "minor"),
    (12, 6, "St. Nicholas the Wonderworker", "major"),
    (12, 9, "Conception of the Theotokos by St. Anna", "minor"),
    (12, 12, "St. Spyridon the Wonderworker", "minor"),
    (12, 20, "Forefeast of the Nativity", "minor"),
    (12, 24, "Eve of the Nativity", "minor"),
    (12, 25, "Nativity of our Lord Jesus Christ", "great"),
    (12, 26, "Synaxis of the Theotokos", "minor"),
    (12, 27, "Holy Protomartyr and Archdeacon Stephen", "minor"),
    (1, 1, "Circumcision of our Lord and St. Basil the Great", "major"),
    (1, 5, "Eve of Theophany", "minor"),
    (1, 6, "Theophany (Baptism of our Lord)", "great"),
    (1, 7, "Synaxis of St. John the Baptist", "minor"),
    (1, 30, "Three Hierarchs: Basil the Great, Gregory the Theologian and John Chrysostom", "major"),
    (2, 2, "Meeting of our Lord in the Temple", "great"),
    (2, 3, "St. Symeon the God-receiver and Anna the Prophetess", "minor"),
    (2, 10, "Holy Hieromartyr Haralambos", "minor"),
    (2, 24, "First and Second Finding of the Head of St. John the Baptist", "minor"),
    (3, 9, "Holy Forty Martyrs of Sebaste", "minor"),
    (3, 25, "Annunciation of the Theotokos", "great"),
    (3, 26, "Synaxis of the Archangel Gabriel", "minor"),
    (4, 23, "Holy Great Martyr George the Trophy-bearer", "major"),
    (4, 25, "Holy Apostle and Evangelist Mark", "minor"),
    (4, 30, "Holy Apostle James, Brother of St. John the Theologian", "minor"),
    (5, 8, "Holy Apostle and Evangelist John the Theologian", "minor"),
    (5, 21, "Holy Emperor Constantine and Helen, Equal to the Apostles", "minor"),
    (5, 25, "Third Finding of the Head of St. John the Baptist", "minor"),
    (6, 11, "Holy Apostles Bartholomew and Barnabas", "minor"),
    (6, 24, "Nativity of St. John the Baptist", "major"),
    (6, 29, "Holy Apostles Peter and Paul", "major"),
    (6, 30, "Synaxis of the Twelve Apostles", "minor"),
    (7, 1, "Holy Unmercenaries Cosmas and Damian of Rome", "minor"),
    (7, 20, "Holy Prophet Elias", "major"),
    (7, 27, "Holy Great Martyr and Healer Panteleimon", "minor"),
    (8, 6, "Transfiguration of our Lord", "great"),
    (8, 15, "Dormition of the Theotokos", "great"),
    (8, 29, "Beheading of St. John the Baptist", "major"),
    (8, 31, "Deposition of the Precious Sash of the Theotokos", "minor"),
]

# Names only. Church-calendar (Julian) dates.
SAINTS = [
    (9, 1, "St. Symeon the Stylite"), (9, 1, "Synaxis of the Theotokos of Miasenae"),
    (9, 2, "Holy Martyr Mamas"), (9, 3, "Holy Hieromartyr Anthimos"),
    (9, 4, "Holy Hieromartyr Babylas"), (9, 5, "Holy Prophet Zacharias, father of the Forerunner"),
    (9, 6, "Miracle of the Archangel Michael at Colossae"),
    (9, 7, "Forefeast of the Nativity of the Theotokos"),
    (9, 8, "Nativity of the Theotokos"),
    (9, 9, "Holy and Righteous Joachim and Anna"),
    (9, 10, "Holy Martyrs Menodora, Metrodora and Nymphodora"),
    (9, 11, "St. Theodora of Alexandria"), (9, 12, "Holy Hieromartyr Autonomos"),
    (9, 13, "Forefeast of the Exaltation of the Cross"),
    (9, 14, "Exaltation of the Precious Cross"),
    (9, 15, "Holy Great Martyr Niketas"), (9, 16, "Holy Great Martyr Euphemia"),
    (9, 17, "Holy Martyrs Sophia and her daughters Faith, Hope and Love"),
    (9, 18, "St. Eumenios, Bishop of Gortyna"),
    (9, 19, "Holy Martyrs Trophimos, Sabbatius and Dorymedon"),
    (9, 20, "Holy Great Martyr Eustathios and his family"),
    (9, 21, "Holy Apostle Quadratus"), (9, 22, "Holy Hieromartyr Phocas of Sinope"),
    (9, 23, "Conception of St. John the Baptist"),
    (9, 24, "Holy Protomartyr Thekla, Equal to the Apostles"),
    (9, 25, "St. Euphrosyne of Alexandria"),
    (9, 26, "Repose of the Holy Apostle and Evangelist John the Theologian"),
    (9, 27, "Holy Martyr Kallistratos"), (9, 28, "St. Chariton the Confessor"),
    (9, 29, "St. Kyriakos the Anchorite"), (9, 30, "Holy Hieromartyr Gregory of Armenia"),
    (10, 1, "Protection of the Theotokos"), (10, 1, "Holy Apostle Ananias"),
    (10, 2, "Holy Hieromartyr Cyprian and Martyr Justina"),
    (10, 3, "Holy Hieromartyr Dionysios the Areopagite"),
    (10, 4, "Holy Hieromartyr Hierotheos of Athens"), (10, 5, "Holy Martyr Charitina"),
    (10, 6, "Holy Apostle Thomas"), (10, 7, "Holy Martyrs Sergius and Bacchus"),
    (10, 8, "St. Pelagia the Penitent"),
    (10, 9, "Holy Apostle James, son of Alphaeus"),
    (10, 10, "Holy Martyrs Eulampios and Eulampia"),
    (10, 11, "Holy Apostle Philip, one of the Seven Deacons"),
    (10, 12, "Holy Martyrs Probos, Tarachos and Andronikos"),
    (10, 13, "Holy Martyrs Karpos and Papylos"),
    (10, 14, "Holy Martyrs Nazarios, Gervasios, Protasios and Celsios"),
    (10, 15, "St. Euthymios the New"), (10, 16, "Holy Martyr Longinos the Centurion"),
    (10, 17, "Holy Prophet Hosea"), (10, 18, "Holy Apostle and Evangelist Luke"),
    (10, 19, "Holy Prophet Joel"), (10, 20, "Holy Great Martyr Artemios"),
    (10, 21, "St. Hilarion the Great"),
    (10, 22, "Holy Equal to the Apostles Aberkios of Hierapolis"),
    (10, 23, "Holy Apostle James, Brother of the Lord"),
    (10, 24, "Holy Martyr Arethas and companions"),
    (10, 25, "Holy Martyrs Markianos and Martyrios"),
    (10, 26, "Holy Great Martyr Demetrios the Myrrh-streamer"),
    (10, 27, "Holy Martyr Nestor"),
    (10, 28, "Holy Martyrs Terence and Neonila"), (10, 29, "Holy Martyr Anastasia the Roman"),
    (10, 30, "Holy Martyrs Zenobios and Zenobia"),
    (10, 31, "Holy Apostles Stachys, Apelles and companions"),
    (11, 1, "Holy Unmercenaries Cosmas and Damian of Asia"),
    (11, 2, "Holy Martyrs Akindynos, Pegasios and companions"),
    (11, 3, "Holy Martyrs Akepsimas, Joseph and Aeithalas"),
    (11, 4, "St. Ioannikios the Great"), (11, 5, "Holy Martyrs Galaktion and Episteme"),
    (11, 6, "St. Paul the Confessor, Archbishop of Constantinople"),
    (11, 7, "Holy Thirty-three Martyrs of Melitene"),
    (11, 8, "Synaxis of the Archangel Michael and the Bodiless Powers"),
    (11, 9, "Holy Martyrs Onesiphoros and Porphyrios"),
    (11, 10, "Holy Apostles Erastos, Olympas and companions"),
    (11, 11, "Holy Martyrs Menas, Victor and Vincent"),
    (11, 12, "St. John the Merciful, Patriarch of Alexandria"),
    (11, 13, "St. John Chrysostom, Archbishop of Constantinople"),
    (11, 14, "Holy Apostle Philip"), (11, 15, "Holy Martyrs Gurias, Samonas and Habib"),
    (11, 16, "Holy Apostle and Evangelist Matthew"),
    (11, 17, "St. Gregory the Wonderworker"),
    (11, 18, "Holy Martyrs Plato and Romanos"), (11, 19, "Holy Prophet Obadiah"),
    (11, 20, "Forefeast of the Entry of the Theotokos"),
    (11, 21, "Entry of the Theotokos into the Temple"),
    (11, 22, "Holy Apostle Philemon and companions"),
    (11, 23, "St. Amphilochios of Iconium"),
    (11, 24, "Holy Great Martyr Catherine"), (11, 24, "Holy Great Martyr Mercurios"),
    (11, 25, "Holy Hieromartyr Clement of Rome"),
    (11, 25, "St. Peter, Archbishop of Alexandria"),
    (11, 26, "St. Alypios the Stylite"), (11, 27, "Holy Great Martyr James the Persian"),
    (11, 28, "St. Stephen the New"), (11, 29, "Holy Martyr Paramonos"),
    (11, 30, "Holy Apostle Andrew the First-called"),
    (12, 1, "Holy Prophet Nahum"), (12, 2, "Holy Prophet Habakkuk"),
    (12, 3, "Holy Prophet Zephaniah"), (12, 4, "Holy Great Martyr Barbara"),
    (12, 5, "St. Sabbas the Sanctified"), (12, 6, "St. Nicholas the Wonderworker"),
    (12, 7, "St. Ambrose, Bishop of Milan"), (12, 8, "St. Patapios"),
    (12, 9, "Conception of the Theotokos by St. Anna"),
    (12, 10, "Holy Martyrs Menas, Hermogenes and Eugraphos"),
    (12, 11, "St. Daniel the Stylite"), (12, 12, "St. Spyridon the Wonderworker"),
    (12, 13, "Holy Martyrs Eustratios, Auxentios, Eugenios, Mardarios and Orestes"),
    (12, 14, "Holy Martyrs Thyrsos, Leukios and companions"),
    (12, 15, "Holy Hieromartyr Eleutherios"), (12, 16, "Holy Prophet Haggai"),
    (12, 17, "Holy Prophet Daniel and the Three Holy Youths"),
    (12, 18, "Holy Martyr Sebastian and companions"),
    (12, 19, "Holy Martyr Boniface"),
    (12, 20, "Holy Hieromartyr Ignatios the God-bearer"),
    (12, 21, "Holy Martyr Juliana of Nicomedia"), (12, 22, "Holy Great Martyr Anastasia"),
    (12, 23, "Holy Ten Martyrs of Crete"), (12, 24, "Holy Martyr Eugenia"),
    (12, 25, "Nativity of our Lord Jesus Christ"),
    (12, 26, "Synaxis of the Theotokos"),
    (12, 27, "Holy Protomartyr and Archdeacon Stephen"),
    (12, 28, "Holy Twenty Thousand Martyrs of Nicomedia"),
    (12, 29, "Holy Innocents slain by Herod"), (12, 30, "Holy Martyr Anysia"),
    (12, 31, "St. Melania the Roman"),
    (1, 1, "Circumcision of our Lord"), (1, 1, "St. Basil the Great"),
    (1, 2, "Forefeast of Theophany"), (1, 2, "St. Sylvester, Pope of Rome"),
    (1, 3, "Holy Prophet Malachi"), (1, 4, "Synaxis of the Seventy Apostles"),
    (1, 5, "Holy Martyrs Theopemptos and Theonas"),
    (1, 6, "Theophany of our Lord"),
    (1, 7, "Synaxis of St. John the Baptist"),
    (1, 8, "St. George the Chozebite"), (1, 9, "Holy Martyr Polyeuktos"),
    (1, 10, "St. Gregory of Nyssa"), (1, 11, "St. Theodosios the Great"),
    (1, 12, "Holy Martyr Tatiana"), (1, 13, "Holy Martyrs Hermylos and Stratonikos"),
    (1, 14, "Holy Fathers slain at Sinai and Raithu"),
    (1, 15, "St. Paul of Thebes"), (1, 16, "Veneration of the Chains of the Apostle Peter"),
    (1, 17, "St. Anthony the Great"),
    (1, 18, "St. Athanasios and St. Cyril, Patriarchs of Alexandria"),
    (1, 19, "St. Makarios the Great of Egypt"),
    (1, 20, "St. Euthymios the Great"), (1, 21, "St. Maximos the Confessor"),
    (1, 22, "Holy Apostle Timothy"), (1, 23, "Holy Hieromartyr Clement of Ancyra"),
    (1, 24, "St. Xenia of Rome"), (1, 25, "St. Gregory the Theologian"),
    (1, 26, "St. Xenophon and his family"),
    (1, 27, "Translation of the relics of St. John Chrysostom"),
    (1, 28, "St. Ephraim the Syrian"),
    (1, 29, "Translation of the relics of St. Ignatios the God-bearer"),
    (1, 30, "Three Hierarchs: Basil the Great, Gregory the Theologian and John Chrysostom"),
    (1, 31, "Holy Unmercenaries Cyrus and John"),
    (2, 1, "Holy Martyr Tryphon"), (2, 2, "Meeting of our Lord"),
    (2, 3, "St. Symeon the God-receiver and Anna the Prophetess"),
    (2, 4, "St. Isidore of Pelusium"), (2, 5, "Holy Martyr Agatha"),
    (2, 6, "St. Boukolos, Bishop of Smyrna"),
    (2, 7, "St. Parthenios, Bishop of Lampsakos"),
    (2, 8, "Holy Great Martyr Theodore the Recruit"),
    (2, 9, "Holy Martyr Nikephoros"), (2, 10, "Holy Hieromartyr Haralambos"),
    (2, 11, "Holy Hieromartyr Blaise of Sebaste"),
    (2, 12, "St. Meletios, Archbishop of Antioch"),
    (2, 13, "St. Martinian"), (2, 14, "St. Auxentios"),
    (2, 15, "Holy Apostle Onesimos"), (2, 16, "Holy Martyr Pamphilos and companions"),
    (2, 17, "Holy Great Martyr Theodore the Tyro"),
    (2, 18, "St. Leo, Pope of Rome"), (2, 19, "Holy Apostle Archippos"),
    (2, 20, "St. Leo, Bishop of Catania"), (2, 21, "St. Timothy of Symbola"),
    (2, 22, "Finding of the relics of the Martyrs at Eugenios"),
    (2, 23, "Holy Hieromartyr Polycarp of Smyrna"),
    (2, 24, "First and Second Finding of the Head of St. John the Baptist"),
    (2, 25, "St. Tarasios, Archbishop of Constantinople"),
    (2, 26, "St. Porphyrios, Bishop of Gaza"),
    (2, 27, "St. Prokopios the Decapolite"), (2, 28, "St. Basil the Confessor"),
    (2, 29, "St. John Cassian"),
    (3, 1, "Holy Martyr Eudokia"), (3, 2, "Holy Hieromartyr Theodotos of Cyrenia"),
    (3, 3, "Holy Martyrs Eutropios, Kleonikos and Basiliskos"),
    (3, 4, "St. Gerasimos of the Jordan"), (3, 5, "Holy Martyr Konon"),
    (3, 6, "Holy Forty-two Martyrs of Amorion"),
    (3, 7, "Holy Hieromartyrs of Cherson"), (3, 8, "St. Theophylaktos of Nicomedia"),
    (3, 9, "Holy Forty Martyrs of Sebaste"), (3, 10, "Holy Martyr Kodratos of Corinth"),
    (3, 11, "St. Sophronios, Patriarch of Jerusalem"),
    (3, 12, "St. Theophanes the Confessor"),
    (3, 13, "Translation of the relics of St. Nikephoros of Constantinople"),
    (3, 14, "St. Benedict of Nursia"), (3, 15, "Holy Martyr Agapios and companions"),
    (3, 16, "Holy Martyr Sabinos"), (3, 17, "St. Alexis, the Man of God"),
    (3, 18, "St. Cyril, Archbishop of Jerusalem"),
    (3, 19, "Holy Martyrs Chrysanthos and Daria"),
    (3, 20, "Holy Fathers slain at the monastery of St. Sabbas"),
    (3, 21, "St. James the Confessor"), (3, 22, "Holy Hieromartyr Basil of Ancyra"),
    (3, 23, "Holy Martyr Nikon and companions"),
    (3, 24, "Forefeast of the Annunciation"), (3, 25, "Annunciation of the Theotokos"),
    (3, 26, "Synaxis of the Archangel Gabriel"), (3, 27, "Holy Martyr Matrona of Thessalonica"),
    (3, 28, "St. Hilarion the New"), (3, 29, "Holy Hieromartyr Mark of Arethusa"),
    (3, 30, "St. John Climacus"), (3, 31, "Holy Hieromartyr Hypatios of Gangra"),
    (4, 1, "St. Mary of Egypt"), (4, 2, "St. Titus the Wonderworker"),
    (4, 3, "St. Niketas the Confessor"), (4, 4, "St. George of Maleon"),
    (4, 5, "Holy Martyrs Claudius and companions"),
    (4, 6, "St. Eutychios, Patriarch of Constantinople"),
    (4, 7, "St. George, Bishop of Mytilene"),
    (4, 8, "Holy Apostles Herodion, Agabos and companions"),
    (4, 9, "Holy Martyr Eupsychios"), (4, 10, "Holy Martyrs Terence and companions"),
    (4, 11, "Holy Hieromartyr Antipas of Pergamon"),
    (4, 12, "St. Basil the Confessor, Bishop of Parium"),
    (4, 13, "Holy Hieromartyr Artemon"),
    (4, 14, "St. Martin the Confessor, Pope of Rome"),
    (4, 15, "Holy Apostle Aristarchos and companions"),
    (4, 16, "Holy Martyrs Agape, Irene and Chionia"),
    (4, 17, "Holy Hieromartyr Symeon of Persia"),
    (4, 18, "St. John, disciple of St. Gregory of Dekapolis"),
    (4, 19, "Holy Hieromartyr Paphnoutios"),
    (4, 20, "St. Theodore Trichinas"),
    (4, 21, "Holy Hieromartyr Januarius and companions"),
    (4, 22, "St. Theodore the Sykeote"),
    (4, 23, "Holy Great Martyr George the Trophy-bearer"),
    (4, 24, "Holy Martyr Sabbas Stratelates"),
    (4, 25, "Holy Apostle and Evangelist Mark"),
    (4, 26, "Holy Hieromartyr Basil of Amasea"),
    (4, 27, "Holy Hieromartyr Symeon, kinsman of the Lord"),
    (4, 28, "Holy Apostles Jason and Sosipater"),
    (4, 29, "Holy Nine Martyrs of Cyzicus"),
    (4, 30, "Holy Apostle James, Brother of St. John the Theologian"),
    (5, 1, "Holy Prophet Jeremiah"), (5, 2, "St. Athanasios the Great"),
    (5, 3, "Holy Martyrs Timothy and Maura"), (5, 4, "Holy Martyr Pelagia"),
    (5, 5, "Holy Great Martyr Irene"), (5, 6, "Holy and Righteous Job"),
    (5, 7, "Appearance of the Sign of the Cross in the sky over Jerusalem"),
    (5, 8, "Holy Apostle and Evangelist John the Theologian"),
    (5, 9, "Holy Prophet Isaiah"), (5, 9, "Holy Martyr Christopher"),
    (5, 10, "Holy Apostle Simon the Zealot"),
    (5, 11, "Holy Hieromartyr Mokios"),
    (5, 12, "St. Epiphanios of Cyprus"), (5, 12, "St. Germanos of Constantinople"),
    (5, 13, "Holy Martyr Glykeria"), (5, 14, "Holy Martyr Isidore of Chios"),
    (5, 15, "St. Pachomios the Great"), (5, 16, "St. Theodore the Sanctified"),
    (5, 17, "Holy Apostle Andronikos and Junia"),
    (5, 18, "Holy Martyrs Peter, Dionysios and companions"),
    (5, 19, "Holy Hieromartyr Patrikios of Prusa"),
    (5, 20, "Holy Martyr Thalleleos"),
    (5, 21, "Holy Emperor Constantine and Helen, Equal to the Apostles"),
    (5, 22, "Holy Martyr Basiliskos"), (5, 23, "St. Michael, Bishop of Synnada"),
    (5, 24, "St. Symeon of the Wonderful Mountain"),
    (5, 25, "Third Finding of the Head of St. John the Baptist"),
    (5, 26, "Holy Apostle Karpos, one of the Seventy"),
    (5, 27, "Holy Hieromartyr Helladios"), (5, 28, "Holy Martyr Eutychios"),
    (5, 29, "Holy Martyr Theodosia of Tyre"), (5, 30, "St. Isaac, founder of the Dalmatos monastery"),
    (5, 31, "Holy Apostle Hermes"),
    (6, 1, "Holy Martyr Justin the Philosopher"),
    (6, 2, "St. Nikephoros, Patriarch of Constantinople"),
    (6, 3, "Holy Martyr Lucillian and companions"),
    (6, 4, "St. Metrophanes, Patriarch of Constantinople"),
    (6, 5, "Holy Hieromartyr Dorotheos of Tyre"),
    (6, 6, "St. Hilarion the New, Abbot of Dalmatos"),
    (6, 7, "Holy Hieromartyr Theodotos of Ancyra"),
    (6, 8, "Translation of the relics of St. Theodore Stratelates"),
    (6, 9, "St. Cyril, Archbishop of Alexandria"),
    (6, 10, "Holy Hieromartyr Timothy of Prusa"),
    (6, 11, "Holy Apostles Bartholomew and Barnabas"),
    (6, 12, "St. Onouphrios the Great"), (6, 13, "Holy Martyr Aquilina"),
    (6, 14, "Holy Prophet Elisha"), (6, 15, "Holy Prophet Amos"),
    (6, 16, "St. Tychon the Wonderworker"),
    (6, 17, "Holy Martyrs Manuel, Sabel and Ishmael"),
    (6, 18, "Holy Martyr Leontios"), (6, 19, "Holy Apostle Jude, Brother of the Lord"),
    (6, 20, "Holy Hieromartyr Methodios of Patara"),
    (6, 21, "Holy Martyr Julian of Tarsus"),
    (6, 22, "Holy Hieromartyr Eusebios of Samosata"),
    (6, 23, "Holy Martyr Agrippina"), (6, 24, "Nativity of St. John the Baptist"),
    (6, 25, "Holy Martyr Febronia"), (6, 26, "St. David of Thessalonica"),
    (6, 27, "St. Sampson the Hospitable"),
    (6, 28, "Translation of the relics of Sts. Cyrus and John"),
    (6, 29, "Holy Apostles Peter and Paul"), (6, 30, "Synaxis of the Twelve Apostles"),
    (7, 1, "Holy Unmercenaries Cosmas and Damian of Rome"),
    (7, 2, "Deposition of the Robe of the Theotokos at Blachernae"),
    (7, 3, "Holy Martyr Hyacinth"), (7, 4, "St. Andrew of Crete"),
    (7, 5, "St. Athanasios of Mount Athos"), (7, 6, "St. Sisoes the Great"),
    (7, 7, "St. Thomas of Maleon"), (7, 8, "Holy Great Martyr Prokopios"),
    (7, 9, "Holy Hieromartyr Pankratios of Taormina"),
    (7, 10, "Holy Forty-five Martyrs of Nikopolis"),
    (7, 11, "Holy Great Martyr Euphemia"), (7, 12, "Holy Martyrs Proklos and Hilarios"),
    (7, 13, "Synaxis of the Archangel Gabriel"), (7, 14, "Holy Apostle Aquila"),
    (7, 15, "Holy Martyrs Kerykos and Julitta"),
    (7, 16, "Holy Hieromartyr Athenogenes"),
    (7, 17, "Holy Great Martyr Marina"), (7, 18, "Holy Martyr Emilianos"),
    (7, 19, "St. Makrina, sister of St. Basil the Great"),
    (7, 20, "Holy Prophet Elias"), (7, 21, "St. Symeon the Fool for Christ"),
    (7, 22, "Holy Myrrh-bearer Mary Magdalene, Equal to the Apostles"),
    (7, 23, "Holy Martyrs Trophimos and Theophilos"),
    (7, 24, "Holy Great Martyr Christina"),
    (7, 25, "Dormition of St. Anna, mother of the Theotokos"),
    (7, 26, "Holy Hieromartyr Hermolaos"),
    (7, 27, "Holy Great Martyr and Healer Panteleimon"),
    (7, 28, "Holy Apostles Prochoros, Nicanor, Timon and Parmenas"),
    (7, 29, "Holy Martyr Kallinikos"), (7, 30, "Holy Apostles Silas and Silvanus"),
    (7, 31, "Forefeast of the Procession of the Cross"),
    (8, 1, "Procession of the Precious Cross"),
    (8, 1, "Holy Seven Maccabean Martyrs"),
    (8, 2, "Translation of the relics of St. Stephen the Protomartyr"),
    (8, 3, "St. Isaac, Dalmatos and Faustus"),
    (8, 4, "Holy Seven Youths of Ephesus"),
    (8, 5, "Forefeast of the Transfiguration"),
    (8, 6, "Transfiguration of our Lord"),
    (8, 7, "Holy Martyr Dometios"), (8, 8, "St. Emilianos the Confessor"),
    (8, 9, "Holy Apostle Matthias"), (8, 10, "Holy Martyr Laurence"),
    (8, 11, "Holy Martyr Euplos"), (8, 12, "Holy Martyrs Photios and Aniketos"),
    (8, 13, "St. Maximos the Confessor"),
    (8, 14, "Forefeast of the Dormition"), (8, 15, "Dormition of the Theotokos"),
    (8, 16, "Translation of the Holy Napkin (Mandylion)"),
    (8, 17, "Holy Martyr Myron"), (8, 18, "Holy Martyrs Floros and Lauros"),
    (8, 19, "Holy Martyr Andrew Stratelates"), (8, 20, "Holy Prophet Samuel"),
    (8, 21, "Holy Apostle Thaddaeus"), (8, 22, "Holy Martyr Agathonikos"),
    (8, 23, "Leave-taking of the Dormition"), (8, 24, "Holy Hieromartyr Eutychios"),
    (8, 25, "Return of the relics of St. Bartholomew"),
    (8, 26, "Holy Martyrs Adrian and Natalia"),
    (8, 27, "St. Poimen the Great"), (8, 28, "St. Moses the Ethiopian"),
    (8, 29, "Beheading of St. John the Baptist"),
    (8, 30, "St. Alexander, Patriarch of Constantinople"),
    (8, 31, "Deposition of the Precious Sash of the Theotokos"),
]


# ---------------------------------------------------------------- build
SCHEMA = """
CREATE TABLE books(
  id INTEGER PRIMARY KEY,
  testament TEXT CHECK (testament IN ('OT','NT')),
  name TEXT,
  abbr TEXT,
  ord INTEGER,
  chapters INTEGER
);
CREATE TABLE verses(
  book_id INTEGER,
  chapter INTEGER,
  verse INTEGER,
  text TEXT
);
CREATE INDEX idx_verses_ref ON verses(book_id, chapter, verse);
CREATE VIRTUAL TABLE verses_fts USING fts5(text, content='verses', content_rowid='rowid');
CREATE TABLE commentary(
  id INTEGER PRIMARY KEY,
  book_id INTEGER,
  chapter INTEGER,
  verse_start INTEGER,
  verse_end INTEGER,
  father TEXT,
  work TEXT,
  text TEXT
);
CREATE INDEX idx_commentary_ref ON commentary(book_id, chapter, verse_start);
CREATE TABLE prayers(
  id INTEGER PRIMARY KEY,
  category TEXT CHECK (category IN ('morning','evening','meals','general','communion')),
  ord INTEGER,
  title TEXT,
  text TEXT,
  source TEXT
);
CREATE TABLE fixed_feasts(
  month INTEGER,
  day INTEGER,
  name TEXT,
  rank TEXT CHECK (rank IN ('great','major','minor'))
);
CREATE TABLE saints(
  month INTEGER,
  day INTEGER,
  name TEXT
);
"""

# OCR mistakes in the archive.org scan of Hapgood 1906, fixed by hand.
OCR_FIXES = [
    ("humUity", "humility"),
    ("EstabHsh", "Establish"),
    ("goqd", "good"),
    (".■■", "?"),
    ("soul }", "soul?"),
    ("{Thrice.)", "(Thrice.)"),
    ('.-"', '?"'),
    ("Holy_Spirit", "Holy Spirit"),
    ("mercy's- sake", "mercy's sake"),
]


def fix_prayer(text):
    for a, b_ in OCR_FIXES:
        text = text.replace(a, b_)
    text = re.sub(r"\s*•\s*$", "", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    return text.strip()


def build():
    books, verses = load_bible()
    book_ids = {b["code"]: b["id"] for b in books}
    vref = {(bid, ch, vs): tx for bid, ch, vs, tx in verses}
    ch_verses = {}
    for bid, ch, vs, tx in verses:
        ch_verses.setdefault((bid, ch), []).append(vs)

    units, skipped = load_commentary()
    comm = map_commentary(units, book_ids, ch_verses)
    prayers = load_prayers(vref, book_ids)

    # fix prayer OCR problems found in the scan
    fixed = []
    for p in prayers:
        t = p["text"]
        if p["title"] == "Prayer of St. Ephraim the Syrian":
            t = re.sub(r"\s*[\{\(\[]\s*Reverence[^A-Za-z]*", " ", t)
            t = re.sub(r"\s*Then twelve lesser reverences.*$", "", t)
            t = re.sub(r"\s+", " ", t).strip()
        if p["title"].startswith("Prayer Before Sleep"):
            t = t.replace("Monastery of the Pandect.", "")
            t = t.replace("i62 THE OFFICE OF GRAND COMPLINE", "")
            # the page break split one paragraph, so join it back
            t = re.sub(r"\s*\n\s*", " ", t).strip()
        fixed.append(dict(p, text=fix_prayer(t)))
    prayers = fixed

    # Ioannikios: the extractor stopped at the first line; rebuild from source
    hp = norm_lines(os.path.join(SRC, "prayers", "hapgood1906_cornell_djvu.txt"))
    i = find_line(hp, r"^The Father is my hope")
    ioan = " ".join(x for x in hp[i:i + 2] if x)
    for p in prayers:
        if p["title"] == "Prayer of St. Ioannikios":
            p["text"] = ioan

    if os.path.exists(OUT):
        os.remove(OUT)
    db = sqlite3.connect(OUT)
    db.executescript(SCHEMA)
    db.executemany("INSERT INTO books(id, testament, name, abbr, ord, chapters) VALUES (?,?,?,?,?,?)",
                   [(b["id"], b["testament"], b["name"], b["abbr"], b["ord"], b["chapters"]) for b in books])
    db.executemany("INSERT INTO verses(book_id, chapter, verse, text) VALUES (?,?,?,?)", verses)
    db.execute("INSERT INTO verses_fts(verses_fts) VALUES ('rebuild')")
    db.executemany(
        "INSERT INTO commentary(book_id, chapter, verse_start, verse_end, father, work, text) VALUES (?,?,?,?,?,?,?)",
        [(bid, ch, a, z, "St. John Chrysostom", "%s, %s" % (u["work"], u["label"]), u["text"])
         for bid, ch, a, z, u in comm])
    order = {}
    rows = []
    for p in prayers:
        order[p["category"]] = order.get(p["category"], 0) + 1
        rows.append((p["category"], order[p["category"]], p["title"], p["text"], p["source"]))
    db.executemany("INSERT INTO prayers(category, ord, title, text, source) VALUES (?,?,?,?,?)", rows)
    db.executemany("INSERT INTO fixed_feasts(month, day, name, rank) VALUES (?,?,?,?)", FIXED_FEASTS)
    db.executemany("INSERT INTO saints(month, day, name) VALUES (?,?,?)", SAINTS)
    db.commit()
    db.execute("INSERT INTO verses_fts(verses_fts) VALUES ('optimize')")
    db.commit()
    db.execute("VACUUM")
    db.close()
    return skipped


if __name__ == "__main__":
    skipped = build()
    print("wrote", OUT)
    for s in skipped:
        print("commentary left out:", s)
