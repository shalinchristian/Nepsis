#!/usr/bin/env python3
"""
Builds a small public-domain stub SQLite database for Nepsis with the exact
production schema expected by the app.

Outputs:
  - assets/db/nepsis.db  (bundled into native iOS/Android builds)
  - public/nepsis.db     (served for Expo Web / PWA builds)
"""

import os
import shutil
import sqlite3

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(ROOT, "assets", "db", "nepsis.db")
PUBLIC_DB_PATH = os.path.join(ROOT, "public", "nepsis.db")

os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
os.makedirs(os.path.dirname(PUBLIC_DB_PATH), exist_ok=True)

if os.path.exists(DB_PATH):
    os.remove(DB_PATH)

conn = sqlite3.connect(DB_PATH)
cur = conn.cursor()

cur.executescript("""
CREATE TABLE books (
  id INTEGER PRIMARY KEY,
  testament TEXT NOT NULL CHECK(testament IN ('OT', 'NT')),
  name TEXT NOT NULL,
  abbr TEXT NOT NULL,
  ord INTEGER NOT NULL,
  chapters INTEGER NOT NULL
);

CREATE TABLE verses (
  book_id INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse INTEGER NOT NULL,
  text TEXT NOT NULL,
  FOREIGN KEY (book_id) REFERENCES books(id)
);

CREATE INDEX idx_verses_lookup ON verses(book_id, chapter, verse);

CREATE VIRTUAL TABLE verses_fts USING fts5(
  text,
  content='verses',
  content_rowid='rowid'
);

CREATE TABLE commentary (
  id INTEGER PRIMARY KEY,
  book_id INTEGER NOT NULL,
  chapter INTEGER NOT NULL,
  verse_start INTEGER NOT NULL,
  verse_end INTEGER NOT NULL,
  father TEXT NOT NULL,
  work TEXT NOT NULL,
  text TEXT NOT NULL
);

CREATE INDEX idx_commentary_lookup ON commentary(book_id, chapter, verse_start, verse_end);

CREATE TABLE prayers (
  id INTEGER PRIMARY KEY,
  category TEXT NOT NULL CHECK(category IN ('morning', 'evening', 'meals', 'general', 'communion')),
  ord INTEGER NOT NULL,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  source TEXT NOT NULL
);

CREATE INDEX idx_prayers_cat ON prayers(category, ord);

CREATE TABLE fixed_feasts (
  month INTEGER NOT NULL,
  day INTEGER NOT NULL,
  name TEXT NOT NULL,
  rank TEXT NOT NULL CHECK(rank IN ('great', 'major', 'minor'))
);

CREATE INDEX idx_fixed_feasts_date ON fixed_feasts(month, day);

CREATE TABLE saints (
  month INTEGER NOT NULL,
  day INTEGER NOT NULL,
  name TEXT NOT NULL
);

CREATE INDEX idx_saints_date ON saints(month, day);
""")

# Books (subset for stub; schema identical to full Orthodox canon)
books = [
    (1, "OT", "Genesis", "Gen", 1, 1),
    (19, "OT", "Psalms", "Ps", 19, 90),
    (40, "NT", "Matthew", "Matt", 40, 6),
    (43, "NT", "John", "John", 43, 15),
    (45, "NT", "Romans", "Rom", 45, 8),
    (46, "NT", "1 Corinthians", "1 Cor", 46, 13),
]
cur.executemany("INSERT INTO books VALUES (?, ?, ?, ?, ?, ?)", books)

verses = [
    # Genesis 1 (Brenton Septuagint, public domain)
    (1, 1, 1, "In the beginning God made the heaven and the earth."),
    (1, 1, 2, "But the earth was unsightly and unfurnished, and darkness was over the deep, and the Spirit of God moved over the water."),
    (1, 1, 3, "And God said, Let there be light, and there was light."),
    (1, 1, 4, "And God saw the light that it was good, and God divided between the light and the darkness."),
    (1, 1, 5, "And God called the light Day, and the darkness he called Night, and there was evening and there was morning, the first day."),
    (1, 1, 26, "And God said, Let us make man according to our image and likeness, and let them have dominion over the fish of the sea, and over the flying creatures of heaven, and over the cattle and all the earth, and over all the reptiles that creep on the earth."),
    (1, 1, 27, "And God made man, according to the image of God he made him, male and female he made them."),
    (1, 1, 31, "And God saw all the things that he had made, and, behold, they were very good. And there was evening and there was morning, the sixth day."),

    # Psalm 1 (LXX / Brenton)
    (19, 1, 1, "Blessed is the man who has not walked in the counsel of the ungodly, and has not stood in the way of sinners, and has not sat in the seat of evil men."),
    (19, 1, 2, "But his pleasure is in the law of the Lord; and in his law will he meditate day and night."),
    (19, 1, 3, "And he shall be as a tree planted by the brooks of waters, which shall yield its fruit in its season, and its leaf shall not fall off; and whatsoever he shall do shall be prospered."),
    (19, 1, 4, "Not so the ungodly: not so: but rather as the chaff which the wind scatters away from the face of the earth."),
    (19, 1, 5, "Therefore the ungodly shall not rise in judgment, nor sinners in the counsel of the righteous."),
    (19, 1, 6, "For the Lord knows the way of the righteous; but the way of the ungodly shall perish."),

    # Psalm 22 LXX (Hebrew 23) — Brenton Septuagint
    (19, 22, 1, "The Lord tends me as a shepherd, and I shall want nothing."),
    (19, 22, 2, "In a place of green grass, there he has made me dwell: he has nourished me by the water of rest."),
    (19, 22, 3, "He has restored my soul: he has guided me into the paths of righteousness, for his name's sake."),
    (19, 22, 4, "Yea, even if I should walk in the midst of the shadow of death, I will not be afraid of evils: for thou art with me; thy rod and thy staff, these have comforted me."),
    (19, 22, 5, "Thou hast prepared a table before me in presence of them that afflict me: thou hast thoroughly anointed my head with oil; and thy cup cheers me like the best wine."),
    (19, 22, 6, "Thy mercy also shall follow me all the days of my life: and my dwelling shall be in the house of the Lord for a very long time."),

    # Psalm 50 LXX (Hebrew 51) — Brenton Septuagint
    (19, 50, 1, "Have mercy upon me, O God, according to thy great mercy; and according to the multitude of thy compassions blot out my transgression."),
    (19, 50, 2, "Wash me thoroughly from mine iniquity, and cleanse me from my sin."),
    (19, 50, 3, "For I am conscious of mine iniquity; and my sin is continually before me."),
    (19, 50, 7, "Thou shalt sprinkle me with hyssop, and I shall be purified: thou shalt wash me, and I shall be made whiter than snow."),
    (19, 50, 10, "Create in me a clean heart, O God; and renew a right spirit in my inward parts."),
    (19, 50, 11, "Cast me not away from thy presence; and remove not thy holy Spirit from me."),
    (19, 50, 12, "Restore to me the joy of thy salvation: establish me with thy directing Spirit."),
    (19, 50, 17, "Sacrifice to God is a broken spirit: a broken and humbled heart God will not despise."),

    # Psalm 90 LXX (Hebrew 91) — Brenton Septuagint
    (19, 90, 1, "He that dwells in the help of the Highest, shall sojourn under the shelter of the God of heaven."),
    (19, 90, 2, "He shall say to the Lord, Thou art my helper and my refuge: my God; I will hope in him."),
    (19, 90, 4, "He shall overshadow thee with his shoulders, and under his wings thou shalt trust: his truth shall cover thee with a shield."),
    (19, 90, 11, "For he shall give his angels charge concerning thee, to keep thee in all thy ways."),

    # Matthew 5 (KJV, public domain)
    (40, 5, 1, "And seeing the multitudes, he went up into a mountain: and when he was set, his disciples came unto him:"),
    (40, 5, 2, "And he opened his mouth, and taught them, saying,"),
    (40, 5, 3, "Blessed are the poor in spirit: for theirs is the kingdom of heaven."),
    (40, 5, 4, "Blessed are they that mourn: for they shall be comforted."),
    (40, 5, 5, "Blessed are the meek: for they shall inherit the earth."),
    (40, 5, 6, "Blessed are they which do hunger and thirst after righteousness: for they shall be filled."),
    (40, 5, 7, "Blessed are the merciful: for they shall obtain mercy."),
    (40, 5, 8, "Blessed are the pure in heart: for they shall see God."),
    (40, 5, 9, "Blessed are the peacemakers: for they shall be called the children of God."),
    (40, 5, 10, "Blessed are they which are persecuted for righteousness' sake: for theirs is the kingdom of heaven."),
    (40, 5, 14, "Ye are the light of the world. A city that is set on an hill cannot be hid."),
    (40, 5, 16, "Let your light so shine before men, that they may see your good works, and glorify your Father which is in heaven."),

    # Matthew 6 (KJV, public domain)
    (40, 6, 6, "But thou, when thou prayest, enter into thy closet, and when thou hast shut thy door, pray to thy Father which is in secret; and thy Father which seeth in secret shall reward thee openly."),
    (40, 6, 9, "After this manner therefore pray ye: Our Father which art in heaven, Hallowed be thy name."),
    (40, 6, 10, "Thy kingdom come. Thy will be done in earth, as it is in heaven."),
    (40, 6, 11, "Give us this day our daily bread."),
    (40, 6, 12, "And forgive us our debts, as we forgive our debtors."),
    (40, 6, 13, "And lead us not into temptation, but deliver us from evil: For thine is the kingdom, and the power, and the glory, for ever. Amen."),
    (40, 6, 33, "But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you."),

    # John 1 (KJV, public domain)
    (43, 1, 1, "In the beginning was the Word, and the Word was with God, and the Word was God."),
    (43, 1, 2, "The same was in the beginning with God."),
    (43, 1, 3, "All things were made by him; and without him was not any thing made that was made."),
    (43, 1, 4, "In him was life; and the life was the light of men."),
    (43, 1, 5, "And the light shineth in darkness; and the darkness comprehended it not."),
    (43, 1, 9, "That was the true Light, which lighteth every man that cometh into the world."),
    (43, 1, 12, "But as many as received him, to them gave he power to become the sons of God, even to them that believe on his name:"),
    (43, 1, 14, "And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth."),
    (43, 1, 16, "And of his fulness have all we received, and grace for grace."),
    (43, 1, 17, "For the law was given by Moses, but grace and truth came by Jesus Christ."),

    # John 15 (KJV, public domain)
    (43, 15, 1, "I am the true vine, and my Father is the husbandman."),
    (43, 15, 4, "Abide in me, and I in you. As the branch cannot bear fruit of itself, except it abide in the vine; no more can ye, except ye abide in me."),
    (43, 15, 5, "I am the vine, ye are the branches: He that abideth in me, and I in him, the same bringeth forth much fruit: for without me ye can do nothing."),
    (43, 15, 9, "As the Father hath loved me, so have I loved you: continue ye in my love."),
    (43, 15, 12, "This is my commandment, That ye love one another, as I have loved you."),
    (43, 15, 13, "Greater love hath no man than this, that a man lay down his life for his friends."),

    # Romans 8 (KJV, public domain)
    (45, 8, 1, "There is therefore now no condemnation to them which are in Christ Jesus, who walk not after the flesh, but after the Spirit."),
    (45, 8, 18, "For I reckon that the sufferings of this present time are not worthy to be compared with the glory which shall be revealed in us."),
    (45, 8, 28, "And we know that all things work together for good to them that love God, to them who are the called according to his purpose."),
    (45, 8, 38, "For I am persuaded, that neither death, nor life, nor angels, nor principalities, nor powers, nor things present, nor things to come,"),
    (45, 8, 39, "Nor height, nor depth, nor any other creature, shall be able to separate us from the love of God, which is in Christ Jesus our Lord."),

    # 1 Corinthians 13 (KJV, public domain)
    (46, 13, 1, "Though I speak with the tongues of men and of angels, and have not charity, I am become as sounding brass, or a tinkling cymbal."),
    (46, 13, 4, "Charity suffereth long, and is kind; charity envieth not; charity vaunteth not itself, is not puffed up,"),
    (46, 13, 7, "Beareth all things, believeth all things, hopeth all things, endureth all things."),
    (46, 13, 8, "Charity never faileth: but whether there be prophecies, they shall fail; whether there be tongues, they shall cease; whether there be knowledge, it shall vanish away."),
    (46, 13, 12, "For now we see through a glass, darkly; but then face to face: now I know in part; but then shall I know even as also I am known."),
    (46, 13, 13, "And now abideth faith, hope, charity, these three; but the greatest of these is charity."),
]
cur.executemany("INSERT INTO verses (book_id, chapter, verse, text) VALUES (?, ?, ?, ?)", verses)
cur.execute("INSERT INTO verses_fts(verses_fts) VALUES ('rebuild')")

commentary = [
    (1, 1, 1, 1, 1, "St. Basil the Great", "Hexaemeron, Homily I",
     "In the beginning God created the heaven and the earth. It was fitting that the world should have a beginning, lest men imagine it to be without origin and co-eternal with God. The creative word is the origin of time itself."),
    (2, 1, 1, 26, 27, "St. John Chrysostom", "Homilies on Genesis, Homily VIII",
     "Notice the counsel taken before the formation of man: 'Let us make.' The Father speaks to the Only-Begotten Son and the Holy Spirit, revealing the dignity of the rational creature formed according to the divine image."),
    (3, 19, 50, 10, 12, "St. Athanasius of Alexandria", "Letter to Marcellinus on the Psalms",
     "When a man has fallen and desires to repent, let him recite the fiftieth Psalm. In asking for a clean heart and a right spirit, he confesses that renewal is not merely human effort but the work of the Holy Spirit within."),
    (4, 40, 5, 3, 3, "St. John Chrysostom", "Homilies on the Gospel of Matthew, Homily XV",
     "What is meant by 'the poor in spirit'? The humble and contrite in mind. He begins here because pride is the root of every evil, while humility is the foundation upon which all other virtues stand."),
    (5, 40, 5, 8, 8, "St. Gregory of Nyssa", "On the Beatitudes, Homily VI",
     "The Lord does not say it is blessed to know something about God, but to have God within oneself. When the mirror of the soul is cleansed of every stain, the divine beauty shines forth in the pure heart."),
    (6, 40, 6, 9, 13, "St. Cyril of Jerusalem", "Catechetical Lecture XXIII (Mystagogical V)",
     "In calling God 'Our Father,' we remember the unspeakable philanthropy by which He has granted adoption to us. And in asking for 'our supersubstantial bread,' we pray both for the nourishment of the body and for the Holy Bread that strengthens the soul."),
    (7, 43, 1, 1, 1, "St. John Chrysostom", "Homilies on the Gospel of John, Homily II",
     "While Moses begins from the earth and ascends to heaven, the Evangelist John begins at once from the heights: 'In the beginning was the Word.' The word 'was' signifies eternal existence without temporal beginning."),
    (8, 43, 1, 1, 3, "St. Basil the Great", "Homily on 'In the Beginning Was the Word'",
     "Why is the Son called the Word? Because He is begotten without passion, is the exact image of the Begetter, reveals the Father completely, and acts as the living creative power through whom all things came to be."),
    (9, 43, 1, 14, 14, "St. Athanasius of Alexandria", "On the Incarnation",
     "The Word was made flesh not by changing His divine nature into flesh, but by taking our humanity to Himself, that He might renew the image in us and destroy death through His own body."),
    (10, 43, 15, 4, 5, "St. Cyril of Alexandria", "Commentary on the Gospel of John, Book X",
     "As the branch draws life-giving sap from the root, so the believer who remains united to Christ by faith, love, and participation in the Mysteries bears the fruit of every virtue."),
    (11, 45, 8, 28, 28, "St. John Chrysostom", "Homilies on Romans, Homily XV",
     "Even afflictions, trials, and losses are turned into instruments of crown and glory for those who love God, because divine providence directs all things toward their salvation."),
    (12, 46, 13, 4, 8, "St. John Chrysostom", "Homilies on 1 Corinthians, Homily XXXIII",
     "Love is the mother of all good things and the badge of Christ's disciples. Prophecies and tongues serve the present age, but love endures into the age to come without end."),
]
cur.executemany("INSERT INTO commentary VALUES (?, ?, ?, ?, ?, ?, ?, ?)", commentary)

prayers = [
    (1, "morning", 1, "The Trisagion Prayers",
     "In the Name of the Father, and of the Son, and of the Holy Spirit. Amen.\n\n"
     "Glory to Thee, our God, glory to Thee.\n\n"
     "O Heavenly King, the Comforter, the Spirit of Truth, Who art everywhere present and fillest all things, Treasury of blessings and Giver of life: come and abide in us, and cleanse us from every impurity, and save our souls, O Good One.\n\n"
     "Holy God, Holy Mighty, Holy Immortal, have mercy on us. (Three times)\n\n"
     "Glory to the Father, and to the Son, and to the Holy Spirit, now and ever, and unto ages of ages. Amen.\n\n"
     "O Most Holy Trinity, have mercy on us. O Lord, cleanse us from our sins. O Master, pardon our transgressions. O Holy One, visit and heal our infirmities, for Thy Name's sake.\n\n"
     "Lord, have mercy. (Three times)\n\n"
     "Our Father, Who art in heaven, hallowed be Thy Name. Thy Kingdom come. Thy will be done, on earth as it is in heaven. Give us this day our daily bread; and forgive us our trespasses, as we forgive those who trespass against us; and lead us not into temptation, but deliver us from the evil one.",
     "Orthodox Horologion (Public Domain)"),
    (2, "morning", 2, "Prayer of St. Macarius the Great",
     "O God, cleanse me a sinner, for I have never done anything good in Thy sight; yet deliver me from the evil one, and let Thy will be in me, that without condemnation I may open my unworthy mouth and praise Thy Holy Name, of the Father, and of the Son, and of the Holy Spirit, now and ever, and unto ages of ages. Amen.",
     "Morning Prayers (Public Domain)"),
    (3, "morning", 3, "Prayer of the Optina Elders",
     "O Lord, grant that I may meet the coming day in peace. Help me in all things to rely upon Thy holy will. In every hour of the day reveal Thy will to me. Bless my dealings with all who surround me. Teach me to treat all that comes to me throughout the day with peace of soul, and with firm conviction that Thy will governs all. In all my deeds and words guide my thoughts and feelings. In unforeseen events let me not forget that all are sent by Thee. Teach me to act firmly and wisely, without embittering and embarrassing others. Give me strength to bear the fatigue of the coming day with all that it shall bring. Direct my will, teach me to pray, pray Thou Thyself in me. Amen.",
     "Optina Pustyn Tradition (Public Domain)"),
    (4, "evening", 1, "Evening Prayer of St. Macarius the Great",
     "O Eternal God and King of all creation, Who hast vouchsafed me to arrive at this hour, forgive me the sins I have committed this day in deed, word, and thought; and cleanse, O Lord, my humble soul from all defilement of flesh and spirit. And grant me, O Lord, to pass the sleep of this night in peace, that when I rise from my lowly bed, I may please Thy Most Holy Name all the days of my life, and trample under foot the enemies, both bodily and bodiless, that war against me. And deliver me, O Lord, from vain thoughts and evil desires which defile me. For Thine is the Kingdom, and the power, and the glory, of the Father, and of the Son, and of the Holy Spirit, now and ever, and unto ages of ages. Amen.",
     "Compline / Evening Prayers (Public Domain)"),
    (5, "evening", 2, "Prayer to the Guardian Angel",
     "O Holy Angel, attendant of my wretched soul and of my afflicted life, forsake me not, a sinner, neither depart from me for my intemperance. Give no place to the evil demon to gain dominion over me through the oppression of this mortal body; but take me by my wretched and outstretched hand, and lead me in the way of salvation. Yea, O holy Angel of God, guardian and protector of my hapless soul and body, forgive me all things whatsoever wherewith I have grieved thee all the days of my life, and if I have sinned in anything this day. Shelter me in this present night, and keep me from every affront of the enemy, lest I anger God by any sin; and intercede with the Lord in my behalf, that He may strengthen me in the fear of Him, and make me a worthy servant of His goodness. Amen.",
     "Orthodox Prayer Book (Public Domain)"),
    (6, "meals", 1, "Prayer Before Meals",
     "The eyes of all look to Thee with hope, O Lord, and Thou givest them their food in due season. Thou openest Thy hand and fillest every living thing with Thy favor.\n\n"
     "Christ our God, bless the food and drink of Thy servants, for holy art Thou always, now and ever, and unto ages of ages. Amen.",
     "Psalm 144 (LXX) & Orthodox Horologion"),
    (7, "meals", 2, "Prayer After Meals",
     "We thank Thee, O Christ our God, that Thou hast satisfied us with Thine earthly gifts; deprive us not of Thy heavenly Kingdom, but as Thou camest into the midst of Thy disciples, O Savior, and gavest them peace, come to us also and save us. Amen.",
     "Orthodox Horologion (Public Domain)"),
    (8, "general", 1, "The Jesus Prayer",
     "Lord Jesus Christ, Son of God, have mercy on me, a sinner.",
     "Philokalia & Orthodox Hesychast Tradition"),
    (9, "general", 2, "The Prayer of St. Ephrem the Syrian",
     "O Lord and Master of my life, take from me the spirit of sloth, faint-heartedness, lust of power, and idle talk.\n\n"
     "But give rather the spirit of chastity, humility, patience, and love to Thy servant.\n\n"
     "Yea, O Lord and King, grant me to see my own faults and not to judge my brother; for blessed art Thou unto ages of ages. Amen.",
     "Lenten Triodion (Public Domain)"),
    (10, "general", 3, "The Symbol of Faith (Nicene-Constantinopolitan Creed)",
     "I believe in one God, the Father Almighty, Maker of heaven and earth, and of all things visible and invisible.\n\n"
     "And in one Lord Jesus Christ, the Son of God, the Only-begotten, begotten of the Father before all ages; Light of Light, true God of true God, begotten, not made, of one essence with the Father, by Whom all things were made;\n\n"
     "Who for us men and for our salvation came down from heaven, and was incarnate of the Holy Spirit and the Virgin Mary, and became man;\n\n"
     "And was crucified for us under Pontius Pilate, and suffered and was buried; and rose again on the third day, according to the Scriptures; and ascended into heaven, and sitteth at the right hand of the Father; and shall come again with glory to judge the living and the dead, Whose Kingdom shall have no end.\n\n"
     "And in the Holy Spirit, the Lord, the Giver of life, Who proceedeth from the Father, Who with the Father and the Son together is worshiped and glorified, Who spake by the prophets.\n\n"
     "In one, holy, catholic, and apostolic Church. I acknowledge one baptism for the remission of sins. I look for the resurrection of the dead, and the life of the world to come. Amen.",
     "First and Second Ecumenical Councils (325, 381)"),
    (11, "communion", 1, "Prayer Before Holy Communion (St. John Chrysostom)",
     "I believe, O Lord, and I confess that Thou art truly the Christ, the Son of the living God, Who camest into the world to save sinners, of whom I am first. I believe also that this is truly Thine own most pure Body, and that this is truly Thine own precious Blood. Therefore I pray Thee: have mercy upon me and forgive my transgressions both voluntary and involuntary, of word and of deed, committed in knowledge or in ignorance. And make me worthy to partake without condemnation of Thy most pure Mysteries, for the remission of my sins, and unto life everlasting. Amen.\n\n"
     "Of Thy Mystical Supper, O Son of God, accept me today as a communicant; for I will not speak of Thy Mystery to Thine enemies, neither like Judas will I give Thee a kiss; but like the thief will I confess Thee: Remember me, O Lord, in Thy Kingdom.\n\n"
     "May the communion of Thy Holy Mysteries be neither to my judgment, nor to my condemnation, O Lord, but to the healing of soul and body. Amen.",
     "Divine Liturgy of St. John Chrysostom (Public Domain)"),
]
cur.executemany("INSERT INTO prayers VALUES (?, ?, ?, ?, ?, ?)", prayers)

# Fixed feasts (church month/day)
fixed_feasts = [
    (1, 1, "Circumcision of Our Lord & St. Basil the Great", "major"),
    (1, 6, "Theophany (Baptism of Our Lord)", "great"),
    (1, 7, "Synaxis of St. John the Baptist", "minor"),
    (1, 30, "Three Holy Hierarchs (Basil, Gregory, John Chrysostom)", "major"),
    (2, 2, "Meeting of Our Lord in the Temple", "great"),
    (3, 25, "Annunciation of the Most Holy Theotokos", "great"),
    (4, 23, "Great-Martyr George the Trophy-Bearer", "major"),
    (5, 21, "Equal-to-the-Apostles Constantine and Helen", "major"),
    (6, 24, "Nativity of St. John the Baptist", "major"),
    (6, 29, "Holy Apostles Peter and Paul", "major"),
    (7, 20, "Holy Prophet Elijah", "major"),
    (8, 6, "Transfiguration of Our Lord", "great"),
    (8, 15, "Dormition of the Most Holy Theotokos", "great"),
    (8, 29, "Beheading of St. John the Baptist", "major"),
    (9, 8, "Nativity of the Most Holy Theotokos", "great"),
    (9, 14, "Universal Exaltation of the Precious and Life-Giving Cross", "great"),
    (10, 1, "Protection of the Most Holy Theotokos", "major"),
    (10, 26, "Great-Martyr Demetrius of Thessalonica", "major"),
    (11, 8, "Synaxis of the Archangel Michael and the Bodiless Powers", "major"),
    (11, 13, "St. John Chrysostom, Archbishop of Constantinople", "major"),
    (11, 21, "Entry of the Most Holy Theotokos into the Temple", "great"),
    (11, 30, "Holy Apostle Andrew the First-Called", "major"),
    (12, 6, "St. Nicholas the Wonderworker, Archbishop of Myra", "major"),
    (12, 25, "Nativity of Our Lord Jesus Christ", "great"),
    (12, 26, "Synaxis of the Most Holy Theotokos", "major"),
    (12, 27, "Holy Protomartyr and Archdeacon Stephen", "minor"),
]
cur.executemany("INSERT INTO fixed_feasts VALUES (?, ?, ?, ?)", fixed_feasts)

# Representative saints (church month/day)
saints = [
    (1, 1, "St. Basil the Great, Archbishop of Caesarea"),
    (1, 6, "Theophany of Our Lord and Savior Jesus Christ"),
    (1, 17, "Venerable Anthony the Great"),
    (1, 25, "St. Gregory the Theologian, Archbishop of Constantinople"),
    (2, 2, "Righteous Simeon the God-Receiver and Anna the Prophetess"),
    (3, 25, "Archangel Gabriel and the Most Holy Theotokos"),
    (4, 23, "Holy Great-Martyr George the Victorious"),
    (6, 29, "Holy Glorious and All-Praised Leaders of the Apostles Peter and Paul"),
    (8, 6, "Transfiguration of Our Lord on Mount Tabor"),
    (8, 15, "Dormition of the Most Holy Theotokos"),
    (9, 14, "Exaltation of the Precious and Life-Giving Cross"),
    (11, 13, "St. John Chrysostom, Archbishop of Constantinople"),
    (12, 6, "St. Nicholas, Archbishop of Myra in Lycia"),
    (12, 16, "Holy Prophet Haggai"),
    (12, 16, "Righteous Empress Theophano of Constantinople"),
    (12, 16, "Martyr Marinus of Rome"),
    (12, 17, "Holy Prophet Daniel and the Three Holy Youths: Ananias, Azarias, and Misael"),
    (12, 25, "Nativity of Our Lord Jesus Christ"),
    (12, 27, "Holy Protomartyr and Archdeacon Stephen"),
    (12, 28, "20,000 Martyrs of Nicomedia"),
    (12, 29, "The 14,000 Holy Innocents slain by Herod at Bethlehem"),
    (12, 29, "Venerable Marcellus, Abbot of the Monastery of the Unsleeping Ones"),
    (12, 29, "Venerable Thaddeus the Confessor of the Studion"),
    (12, 30, "Virgin-Martyr Anysia of Thessalonica"),
    (12, 31, "Venerable Melania the Younger of Rome"),
]
cur.executemany("INSERT INTO saints VALUES (?, ?, ?)", saints)

conn.commit()
conn.close()

shutil.copy2(DB_PATH, PUBLIC_DB_PATH)
print(f"Built stub DB at {DB_PATH} ({os.path.getsize(DB_PATH)} bytes) and copied to {PUBLIC_DB_PATH}")
