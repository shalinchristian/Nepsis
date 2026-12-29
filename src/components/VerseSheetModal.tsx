import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { db, type Book, type Commentary, type Verse } from '../db/database';
import { useApp } from '../context/AppContext';
import { makeVerseKey, type HighlightColor } from '../storage/userStore';
import { FONTS, RADII, SPACING } from '../theme/tokens';
import { formatChapterTitle } from '../utils/psalmNumbering';
import { CommentaryCard } from './CommentaryCard';
import { VerseText } from './VerseText';
import {
  ezraNehemiahLabel,
  isEzraNehemiah,
  isOmittedVerse,
} from '../utils/scriptureText';

interface Props {
  visible: boolean;
  book: Book | null;
  verse: Verse | null;
  onClose: () => void;
}

export function VerseSheetModal({ visible, book, verse, onClose }: Props) {
  const { colors, userData, toggleBookmark, setHighlight, saveNote, deleteNote } = useApp();
  const [commentaries, setCommentaries] = useState<Commentary[]>([]);
  const [loading, setLoading] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');

  const key = book && verse ? makeVerseKey(book.code, verse.chapter, verse.verse) : '';
  const isBookmarked = key ? userData.bookmarks.some((b) => b.id === key) : false;
  const activeHighlight = key ? userData.highlights[key] ?? null : null;
  const existingNote = key ? userData.notes[key] ?? null : null;

  useEffect(() => {
    if (!visible || !book || !verse) return;
    setNoteDraft(existingNote?.note ?? '');
    setNoteOpen(Boolean(existingNote));
    let alive = true;
    setLoading(true);
    db.getCommentaryForVerse(book.id, verse.chapter, verse.verse)
      .then((rows) => {
        if (alive) setCommentaries(rows);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [visible, book, verse, existingNote]);

  if (!book || !verse) return null;

  const refTitle = `${
    isEzraNehemiah(book.name)
      ? ezraNehemiahLabel(verse.chapter)
      : formatChapterTitle(book.name, verse.chapter)
  }:${verse.verse}`;
  const omitted = isOmittedVerse(verse.text);

  const swatches: { color: HighlightColor; fill: string; label: string }[] = [
    { color: 'gold', fill: colors.highlightGold, label: 'Gold' },
    { color: 'burgundy', fill: colors.highlightBurgundy, label: 'Burgundy' },
    { color: 'sage', fill: colors.highlightSage, label: 'Sage' },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.borderStrong }]} />

          <View style={styles.headerRow}>
            <Text style={[styles.refTitle, { color: colors.accent }]}>{refTitle}</Text>
            <Pressable
              onPress={onClose}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close verse sheet"
              style={[styles.closeBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {omitted ? (
              <Text
                style={[
                  styles.verseQuote,
                  styles.omittedQuote,
                  { color: colors.textMuted, borderLeftColor: colors.borderStrong },
                ]}
              >
                Omitted in this text
              </Text>
            ) : (
              <VerseText
                text={verse.text}
                markerColor={colors.gold}
                style={[
                  styles.verseQuote,
                  { color: colors.text, borderLeftColor: colors.accent },
                ]}
              />
            )}

            {/* Action bar: Bookmark, Highlights, Note */}
            <View
              style={[
                styles.actionBar,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Pressable
                onPress={() =>
                  toggleBookmark({
                    bookCode: book.code,
                    bookName: book.name,
                    chapter: verse.chapter,
                    verse: verse.verse,
                    text: verse.text,
                  })
                }
                style={styles.actionBtn}
                accessibilityRole="button"
              >
                <Ionicons
                  name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={18}
                  color={isBookmarked ? colors.accent : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.actionLabel,
                    { color: isBookmarked ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {isBookmarked ? 'Saved' : 'Bookmark'}
                </Text>
              </Pressable>

              <View style={[styles.dividerV, { backgroundColor: colors.border }]} />

              <View style={styles.swatchRow}>
                {swatches.map((s) => {
                  const selected = activeHighlight === s.color;
                  return (
                    <Pressable
                      key={s.color}
                      onPress={() =>
                        setHighlight(
                          book.code,
                          verse.chapter,
                          verse.verse,
                          selected ? null : s.color
                        )
                      }
                      accessibilityLabel={`Highlight ${s.label}`}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: s.fill,
                          borderColor: selected ? colors.accent : colors.borderStrong,
                          borderWidth: selected ? 2 : 1,
                        },
                      ]}
                    >
                      {selected && (
                        <Ionicons name="checkmark" size={12} color={colors.accent} />
                      )}
                    </Pressable>
                  );
                })}
              </View>

              <View style={[styles.dividerV, { backgroundColor: colors.border }]} />

              <Pressable
                onPress={() => setNoteOpen((v) => !v)}
                style={styles.actionBtn}
                accessibilityRole="button"
              >
                <Ionicons
                  name={existingNote ? 'document-text' : 'create-outline'}
                  size={18}
                  color={existingNote || noteOpen ? colors.accent : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.actionLabel,
                    {
                      color:
                        existingNote || noteOpen ? colors.accent : colors.textSecondary,
                    },
                  ]}
                >
                  Note
                </Text>
              </Pressable>
            </View>

            {/* Personal Note Editor */}
            {noteOpen && (
              <View
                style={[
                  styles.noteBox,
                  { backgroundColor: colors.bg, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.sectionKicker, { color: colors.textMuted }]}>
                  PERSONAL NOTE
                </Text>
                <TextInput
                  value={noteDraft}
                  onChangeText={setNoteDraft}
                  placeholder="Write a reflection on this verse..."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={[styles.noteInput, { color: colors.text }]}
                />
                <View style={styles.noteActions}>
                  {existingNote && (
                    <Pressable
                      onPress={() => {
                        deleteNote(book.code, verse.chapter, verse.verse);
                        setNoteDraft('');
                        setNoteOpen(false);
                      }}
                      style={styles.noteDeleteBtn}
                    >
                      <Text style={[styles.noteDeleteText, { color: colors.textMuted }]}>
                        Remove
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    onPress={() => {
                      saveNote({
                        bookCode: book.code,
                        bookName: book.name,
                        chapter: verse.chapter,
                        verse: verse.verse,
                        note: noteDraft,
                      });
                    }}
                    style={[styles.noteSaveBtn, { backgroundColor: colors.accent }]}
                  >
                    <Text style={[styles.noteSaveText, { color: colors.accentText }]}>
                      Save Note
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Church Fathers Commentary */}
            <View style={styles.commentarySection}>
              <Text style={[styles.sectionKicker, { color: colors.textMuted }]}>
                ST. JOHN CHRYSOSTOM
              </Text>

              {loading ? (
                <ActivityIndicator color={colors.accent} style={{ marginVertical: 20 }} />
              ) : commentaries.length === 0 ? (
                <View
                  style={[
                    styles.emptyBox,
                    { backgroundColor: colors.bg, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                    {omitted
                      ? 'This verse is not included in the text used here.'
                      : `No commentary from St. John Chrysostom is included for ${book.name} yet. His commentary is available for Matthew, John, Acts, the letters of Paul, and Hebrews.`}
                  </Text>
                </View>
              ) : (
                <>
                  <Text style={[styles.rangeNote, { color: colors.textMuted }]}>
                    Each homily is shown for the passage where it begins.
                  </Text>
                  {commentaries.map((c) => (
                    <CommentaryCard key={c.id} commentary={c} bookName={book.name} />
                  ))}
                </>
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 13, 11, 0.52)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    maxHeight: '82%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    paddingHorizontal: SPACING.lg,
    paddingTop: 10,
    paddingBottom: SPACING.xl,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  refTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15,
    letterSpacing: 0.2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flexGrow: 0,
  },
  scrollContent: {
    paddingBottom: 20,
    gap: 16,
  },
  verseQuote: {
    fontFamily: FONTS.serifRegular,
    fontSize: 19,
    lineHeight: 29,
    borderLeftWidth: 2,
    paddingLeft: 12,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  actionLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  dividerV: {
    width: 1,
    height: 20,
  },
  swatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  noteInput: {
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  noteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 12,
  },
  noteDeleteBtn: {
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  noteDeleteText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  noteSaveBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.sm,
  },
  noteSaveText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  commentarySection: {
    gap: 10,
  },
  sectionKicker: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.0,
  },
  commentaryCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  fatherName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  workTitle: {
    fontFamily: FONTS.serifItalic,
    fontSize: 14,
    marginBottom: 4,
  },
  commentaryText: {
    fontFamily: FONTS.serifRegular,
    fontSize: 17,
    lineHeight: 26,
  },
  omittedQuote: {
    fontFamily: FONTS.serifItalic,
  },
  rangeNote: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: -4,
  },
  emptyBox: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 14,
  },
  emptyText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    lineHeight: 19,
  },
});
