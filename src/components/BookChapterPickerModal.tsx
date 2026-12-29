import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { db, type Book, type Testament } from '../db/database';
import { useApp } from '../context/AppContext';
import { FONTS, RADII, SPACING } from '../theme/tokens';
import { isPsalmsBook, lxxToHebrewPsalm } from '../utils/psalmNumbering';
import {
  ezraNehemiahLabel,
  isEzraNehemiah,
  NEHEMIAH_START_CHAPTER,
} from '../utils/scriptureText';

interface Props {
  visible: boolean;
  currentBookId: number;
  currentChapter: number;
  onSelect: (bookId: number, chapter: number) => void;
  onClose: () => void;
}

export function BookChapterPickerModal({
  visible,
  currentBookId,
  currentChapter,
  onSelect,
  onClose,
}: Props) {
  const { books, colors } = useApp();
  const [testament, setTestament] = useState<Testament>('NT');
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [chapters, setChapters] = useState<number[]>([]);

  useEffect(() => {
    if (!visible) return;
    const current = books.find((b) => b.id === currentBookId) ?? null;
    if (current) {
      setTestament(current.testament);
    }
    setSelectedBook(null);
  }, [visible, currentBookId, books]);

  const handleOpenBook = async (book: Book) => {
    setSelectedBook(book);
    const avail = await db.getAvailableChapters(book.id);
    setChapters(avail);
  };

  const filteredBooks = books.filter((b) => b.testament === testament);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.container,
            { backgroundColor: colors.bg, borderColor: colors.border },
          ]}
        >
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            {selectedBook ? (
              <Pressable
                onPress={() => setSelectedBook(null)}
                style={styles.backBtn}
                hitSlop={10}
              >
                <Ionicons name="chevron-back" size={20} color={colors.accent} />
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                  {selectedBook.name}
                </Text>
              </Pressable>
            ) : (
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                Select Book
              </Text>
            )}
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: colors.surfaceSubtle }]}
              hitSlop={10}
            >
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          {!selectedBook ? (
            <>
              {/* OT / NT Segmented Control */}
              <View style={styles.segmentWrap}>
                <View
                  style={[
                    styles.segmentTrack,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  ]}
                >
                  {(['OT', 'NT'] as Testament[]).map((t) => {
                    const active = testament === t;
                    return (
                      <Pressable
                        key={t}
                        onPress={() => setTestament(t)}
                        style={[
                          styles.segmentBtn,
                          active && { backgroundColor: colors.surface },
                        ]}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            { color: active ? colors.accent : colors.textSecondary },
                          ]}
                        >
                          {t === 'OT' ? 'Old Testament (LXX)' : 'New Testament'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <ScrollView contentContainerStyle={styles.listContent}>
                {filteredBooks.map((book) => {
                  const isCurrent = book.id === currentBookId;
                  return (
                    <Pressable
                      key={book.id}
                      onPress={() => void handleOpenBook(book)}
                      style={[
                        styles.bookRow,
                        {
                          backgroundColor: isCurrent ? colors.accentSoft : colors.surface,
                          borderColor: isCurrent ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <View>
                        <Text
                          style={[
                            styles.bookName,
                            { color: isCurrent ? colors.accent : colors.text },
                          ]}
                        >
                          {book.name}
                        </Text>
                        {isEzraNehemiah(book.name) && (
                          <Text style={[styles.bookSub, { color: colors.textMuted }]}>
                            Ezra: chapters 1–10 · Nehemiah: chapters 11–23
                          </Text>
                        )}
                        {isPsalmsBook(book.name) && (
                          <Text style={[styles.bookSub, { color: colors.textMuted }]}>
                            Septuagint (LXX) numbering with Hebrew equivalents
                          </Text>
                        )}
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={colors.textMuted}
                      />
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : (
            <ScrollView contentContainerStyle={styles.chapterGridWrap}>
              {isEzraNehemiah(selectedBook.name) && (
                <Text style={[styles.lxxNote, { color: colors.textSecondary }]}>
                  Brenton prints Ezra and Nehemiah as one book. Chapters 1–10 are Ezra;
                  Nehemiah begins at chapter 11.
                </Text>
              )}
              {isPsalmsBook(selectedBook.name) && (
                <Text style={[styles.lxxNote, { color: colors.textSecondary }]}>
                  Psalms follow Septuagint (LXX) numbering. Hebrew/KJV numbers are shown
                  underneath where they differ.
                </Text>
              )}
              <View style={styles.chapterGrid}>
                {chapters.map((ch) => {
                  const active =
                    selectedBook.id === currentBookId && ch === currentChapter;
                  const heb = isPsalmsBook(selectedBook.name)
                    ? lxxToHebrewPsalm(ch)
                    : null;
                  return (
                    <Pressable
                      key={ch}
                      onPress={() => {
                        onSelect(selectedBook.id, ch);
                        onClose();
                      }}
                      style={[
                        styles.chapterCell,
                        {
                          backgroundColor: active ? colors.accent : colors.surface,
                          borderColor: active ? colors.accent : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chapterNum,
                          { color: active ? colors.accentText : colors.text },
                        ]}
                      >
                        {ch}
                      </Text>
                      {isEzraNehemiah(selectedBook.name) && (
                        <Text
                          style={[
                            styles.chapterHeb,
                            { color: active ? colors.accentText : colors.textMuted },
                          ]}
                        >
                          {ch < NEHEMIAH_START_CHAPTER
                            ? `Ezra ${ch}`
                            : `Neh ${ch - NEHEMIAH_START_CHAPTER + 1}`}
                        </Text>
                      )}
                      {heb && (
                        <Text
                          style={[
                            styles.chapterHeb,
                            { color: active ? colors.accentText : colors.textMuted },
                          ]}
                        >
                          Heb {heb}
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          )}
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
  container: {
    height: '82%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentWrap: {
    paddingHorizontal: SPACING.lg,
    paddingTop: 14,
    paddingBottom: 6,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  segmentText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  listContent: {
    padding: SPACING.lg,
    gap: 10,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
  },
  bookName: {
    fontFamily: FONTS.sansMedium,
    fontSize: 15,
  },
  bookSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 2,
  },
  chapterGridWrap: {
    padding: SPACING.lg,
    gap: 14,
  },
  lxxNote: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  chapterGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chapterCell: {
    width: 64,
    minHeight: 54,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  chapterNum: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
  },
  chapterHeb: {
    fontFamily: FONTS.sansRegular,
    fontSize: 10,
    marginTop: 1,
  },
});
