import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context/AppContext';
import { db, type Verse } from '../../src/db/database';
import { makeVerseKey } from '../../src/storage/userStore';
import { BookChapterPickerModal } from '../../src/components/BookChapterPickerModal';
import { VerseSheetModal } from '../../src/components/VerseSheetModal';
import { speakText, stopSpeaking } from '../../src/services/speech';
import { FONTS, RADII, SPACING } from '../../src/theme/tokens';
import { formatChapterTitle, isPsalmsBook, lxxToHebrewPsalm } from '../../src/utils/psalmNumbering';
import { VerseText } from '../../src/components/VerseText';
import {
  ezraNehemiahLabel,
  isEzraNehemiah,
  isOmittedVerse,
  NEHEMIAH_START_CHAPTER,
  plainVerseText,
} from '../../src/utils/scriptureText';

export default function BibleScreen() {
  const router = useRouter();
  const { colors, books, userData, setLastPosition, updateSettings } = useApp();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const { bookCode, chapter } = userData.lastPosition;
  const currentBook = useMemo(
    () => books.find((b) => b.code === bookCode) ?? books[0] ?? null,
    [books, bookCode]
  );
  const bookId = currentBook?.id ?? 0;

  const [verses, setVerses] = useState<Verse[]>([]);
  const [availableChapters, setAvailableChapters] = useState<number[]>([]);
  const [commentaryVerseSet, setCommentaryVerseSet] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedVerse, setSelectedVerse] = useState<Verse | null>(null);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!currentBook) return;
    let alive = true;
    setLoading(true);
    stopSpeaking();
    setSpeaking(false);

    Promise.all([
      db.getChapterVerses(currentBook.id, chapter),
      db.getAvailableChapters(currentBook.id),
      db.getChapterCommentaryVerses(currentBook.id, chapter),
    ])
      .then(([vRows, chaps, commVerses]) => {
        if (!alive) return;
        setVerses(vRows);
        setAvailableChapters(chaps);
        setCommentaryVerseSet(new Set(commVerses));
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [currentBook, chapter]);

  const chapterIndex = availableChapters.indexOf(chapter);
  const prevChapter = chapterIndex > 0 ? availableChapters[chapterIndex - 1] : null;
  const nextChapter =
    chapterIndex >= 0 && chapterIndex < availableChapters.length - 1
      ? availableChapters[chapterIndex + 1]
      : null;

  const fontSize = userData.settings.fontSize;
  const lineHeight = Math.round(fontSize * 1.62);

  const toggleReadAloud = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (verses.length === 0) return;
    const text = verses
      .filter((v) => !isOmittedVerse(v.text))
      .map((v) => plainVerseText(v.text))
      .join(' ');
    setSpeaking(true);
    speakText(text, () => setSpeaking(false));
  };

  const adjustFont = (delta: number) => {
    const next = Math.max(16, Math.min(26, fontSize + delta));
    updateSettings({ fontSize: next });
  };

  const getHighlightBg = (v: Verse): string | undefined => {
    if (!currentBook) return undefined;
    const k = makeVerseKey(currentBook.code, v.chapter, v.verse);
    const hl = userData.highlights[k];
    if (hl === 'gold') return colors.highlightGold;
    if (hl === 'burgundy') return colors.highlightBurgundy;
    if (hl === 'sage') return colors.highlightSage;
    return undefined;
  };

  const isEzraNeh = currentBook ? isEzraNehemiah(currentBook.name) : false;
  const headerTitle = currentBook
    ? isEzraNeh
      ? `${ezraNehemiahLabel(chapter)}`
      : formatChapterTitle(currentBook.name, chapter)
    : 'Bible';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      {/* Top Toolbar */}
      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <Pressable
          onPress={() => setPickerOpen(true)}
          style={[styles.pickerBtn, { backgroundColor: colors.surfaceSubtle }]}
          accessibilityRole="button"
          accessibilityLabel="Choose Bible book and chapter"
        >
          <Text style={[styles.pickerText, { color: colors.text }]} numberOfLines={1}>
            {headerTitle}
          </Text>
          <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
        </Pressable>

        <View style={styles.toolbarActions}>
          <Pressable
            onPress={() => adjustFont(-2)}
            hitSlop={6}
            accessibilityLabel="Decrease font size"
            style={styles.iconBtn}
          >
            <Text style={[styles.fontBtnText, { color: colors.textSecondary }]}>A-</Text>
          </Pressable>
          <Pressable
            onPress={() => adjustFont(2)}
            hitSlop={6}
            accessibilityLabel="Increase font size"
            style={styles.iconBtn}
          >
            <Text style={[styles.fontBtnText, { color: colors.textSecondary }]}>A+</Text>
          </Pressable>
          <Pressable
            onPress={toggleReadAloud}
            hitSlop={6}
            accessibilityLabel={speaking ? 'Stop reading aloud' : 'Read chapter aloud'}
            style={[
              styles.iconBtn,
              speaking && { backgroundColor: colors.accentSoft, borderRadius: 8 },
            ]}
          >
            <Ionicons
              name={speaking ? 'stop-circle-outline' : 'volume-medium-outline'}
              size={20}
              color={speaking ? colors.accent : colors.textSecondary}
            />
          </Pressable>
          <Pressable
            onPress={() => router.push('/search')}
            hitSlop={6}
            accessibilityLabel="Search the Bible"
            style={styles.iconBtn}
          >
            <Ionicons name="search-outline" size={20} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.readerContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Chapter Title Block */}
          {currentBook && (
            <View style={styles.chapterHeader}>
              <Text style={[styles.bookOverline, { color: colors.textMuted }]}>
                {currentBook.testament === 'OT'
                  ? 'OLD TESTAMENT · SEPTUAGINT'
                  : 'NEW TESTAMENT'}
              </Text>
              <Text style={[styles.chapterHeading, { color: colors.text }]}>
                {headerTitle}
              </Text>
              {isEzraNeh && (
                <Text style={[styles.lxxHint, { color: colors.textMuted }]}>
                  {chapter < NEHEMIAH_START_CHAPTER
                    ? `Ezra ${chapter}, printed as chapter ${chapter} of Ezra and Nehemiah.`
                    : `Nehemiah ${chapter - NEHEMIAH_START_CHAPTER + 1}, printed as chapter ${chapter} of Ezra and Nehemiah.`}
                </Text>
              )}
              {chapter === NEHEMIAH_START_CHAPTER && isEzraNeh && (
                <View style={[styles.sectionDivider, { borderColor: colors.border }]}>
                  <Text style={[styles.sectionDividerText, { color: colors.gold }]}>
                    THE BOOK OF NEHEMIAH
                  </Text>
                </View>
              )}
              {isPsalmsBook(currentBook.name) && lxxToHebrewPsalm(chapter) && (
                <Text style={[styles.lxxHint, { color: colors.textMuted }]}>
                  Septuagint Psalm {chapter} corresponds to Hebrew/KJV Psalm{' '}
                  {lxxToHebrewPsalm(chapter)}.
                </Text>
              )}
              <Text style={[styles.tapHint, { color: colors.textMuted }]}>
                {verses.some((v) => commentaryVerseSet.has(v.verse))
                  ? "Tap any verse for St. John Chrysostom's commentary, bookmarks, or notes. A gold dot marks verses with commentary."
                  : 'Tap any verse to bookmark, highlight, or add a note.'}
              </Text>
            </View>
          )}

          {/* Verses */}
          <View style={styles.verseList}>
            {verses.map((v) => {
              const key = currentBook
                ? makeVerseKey(currentBook.code, v.chapter, v.verse)
                : '';
              const hasBookmark = userData.bookmarks.some((b) => b.id === key);
              const hasNote = Boolean(userData.notes[key]);
              const hasCommentary = commentaryVerseSet.has(v.verse) && !isOmittedVerse(v.text);
              const hlBg = getHighlightBg(v);

              return (
                <Pressable
                  key={v.verse}
                  onPress={() => setSelectedVerse(v)}
                  style={({ pressed }) => [
                    styles.verseBlock,
                    hlBg ? { backgroundColor: hlBg, borderRadius: RADII.sm } : null,
                    pressed ? { opacity: 0.75 } : null,
                  ]}
                >
                  <View style={styles.verseNumCol}>
                    <Text style={[styles.verseNum, { color: colors.accent }]}>
                      {v.verse}
                    </Text>
                    <View style={styles.indicators}>
                      {hasCommentary && (
                        <View
                          style={[styles.commDot, { backgroundColor: colors.gold }]}
                        />
                      )}
                      {hasBookmark && (
                        <Ionicons name="bookmark" size={10} color={colors.accent} />
                      )}
                      {hasNote && (
                        <Ionicons
                          name="document-text"
                          size={10}
                          color={colors.textMuted}
                        />
                      )}
                    </View>
                  </View>
                  {isOmittedVerse(v.text) ? (
                    <Text
                      style={[
                        styles.omittedText,
                        { color: colors.textMuted, fontSize: Math.round(fontSize * 0.85) },
                      ]}
                    >
                      Omitted in this text
                    </Text>
                  ) : (
                    <VerseText
                      text={v.text}
                      markerColor={colors.gold}
                      style={[
                        styles.verseText,
                        { color: colors.text, fontSize, lineHeight },
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>

          {/* Chapter Navigation Footer */}
          {currentBook && (
            <View style={[styles.navFooter, { borderTopColor: colors.border }]}>
              <Pressable
                disabled={prevChapter === null}
                onPress={() => {
                  if (prevChapter !== null) {
                    setLastPosition({ bookCode: currentBook.code, chapter: prevChapter });
                  }
                }}
                style={[
                  styles.navBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: prevChapter === null ? 0.35 : 1,
                  },
                ]}
              >
                <Ionicons name="chevron-back" size={16} color={colors.text} />
                <Text style={[styles.navBtnText, { color: colors.text }]}>
                  {prevChapter !== null ? `Ch. ${prevChapter}` : 'Start'}
                </Text>
              </Pressable>

              <Pressable
                disabled={nextChapter === null}
                onPress={() => {
                  if (nextChapter !== null) {
                    setLastPosition({ bookCode: currentBook.code, chapter: nextChapter });
                  }
                }}
                style={[
                  styles.navBtn,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: nextChapter === null ? 0.35 : 1,
                  },
                ]}
              >
                <Text style={[styles.navBtnText, { color: colors.text }]}>
                  {nextChapter !== null ? `Ch. ${nextChapter}` : 'End'}
                </Text>
                <Ionicons name="chevron-forward" size={16} color={colors.text} />
              </Pressable>
            </View>
          )}
        </ScrollView>
      )}

      <BookChapterPickerModal
        visible={pickerOpen}
        currentBookId={bookId}
        currentChapter={chapter}
        onSelect={(bId, ch) => {
          const picked = books.find((b) => b.id === bId);
          if (picked) setLastPosition({ bookCode: picked.code, chapter: ch });
        }}
        onClose={() => setPickerOpen(false)}
      />

      <VerseSheetModal
        visible={selectedVerse !== null}
        book={currentBook}
        verse={selectedVerse}
        onClose={() => setSelectedVerse(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 8,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.md,
    maxWidth: '52%',
  },
  pickerText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    minWidth: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  fontBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  readerContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: 40,
  },
  chapterHeader: {
    marginBottom: 22,
    gap: 4,
  },
  bookOverline: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.1,
  },
  chapterHeading: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 30,
    lineHeight: 36,
  },
  lxxHint: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 2,
  },
  tapHint: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 4,
  },
  verseList: {
    gap: 6,
  },
  verseBlock: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 6,
    gap: 10,
  },
  verseNumCol: {
    width: 24,
    alignItems: 'center',
    paddingTop: 5,
    gap: 4,
  },
  verseNum: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 12,
  },
  indicators: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
  },
  commDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  omittedText: {
    flex: 1,
    fontFamily: FONTS.serifItalic,
    paddingTop: 2,
  },
  sectionDivider: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  sectionDividerText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  verseText: {
    flex: 1,
    fontFamily: FONTS.serifRegular,
  },
  navFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 28,
    paddingTop: 18,
    borderTopWidth: 1,
    gap: 12,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  navBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
  },
});
