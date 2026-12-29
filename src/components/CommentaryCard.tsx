import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Commentary } from '../db/database';
import { useApp } from '../context/AppContext';
import { FONTS, RADII } from '../theme/tokens';
import { commentaryLabel, commentarySource } from '../utils/commentaryLabel';
import { HARSH_PASSAGE_NOTE, hasHarshPassageAboutJews } from '../utils/harshPassages';

const PREVIEW_CHARS = 1400;

function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}

export function CommentaryCard({
  commentary,
  bookName,
}: {
  commentary: Commentary;
  bookName: string;
}) {
  const { colors } = useApp();
  const [expanded, setExpanded] = useState(false);
  const paragraphs = useMemo(() => splitParagraphs(commentary.text), [commentary.text]);
  const total = commentary.text.length;
  const long = total > PREVIEW_CHARS + 400;

  const shown = useMemo(() => {
    if (!long || expanded) return paragraphs;
    const out: string[] = [];
    let used = 0;
    for (const p of paragraphs) {
      out.push(p);
      used += p.length;
      if (used >= PREVIEW_CHARS) break;
    }
    return out;
  }, [paragraphs, long, expanded]);

  const label = commentaryLabel(bookName, commentary);
  const harsh = useMemo(() => hasHarshPassageAboutJews(commentary.text), [commentary.text]);

  return (
    <View
      style={[styles.card, { backgroundColor: colors.bg, borderColor: colors.border }]}
    >
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.father, { color: colors.gold }]}>{commentary.father}</Text>
      <Text style={[styles.source, { color: colors.textMuted }]}>
        {commentarySource(commentary.work)}
      </Text>
      {harsh && (
        <View style={[styles.contextNote, { borderLeftColor: colors.gold, backgroundColor: colors.surface }]}>
          <Text style={[styles.contextText, { color: colors.textSecondary }]}>
            {HARSH_PASSAGE_NOTE}
          </Text>
        </View>
      )}
      <View style={styles.paragraphs}>
        {shown.map((p, i) => (
          <Text key={i} style={[styles.paragraph, { color: colors.text }]}>
            {p}
          </Text>
        ))}
      </View>
      {long && (
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          accessibilityRole="button"
          style={[styles.moreBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
        >
          <Text style={[styles.moreText, { color: colors.accent }]}>
            {expanded ? 'Show less' : 'Read the full homily'}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 14,
    gap: 3,
  },
  label: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 19,
    lineHeight: 25,
  },
  father: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  source: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginBottom: 6,
  },
  contextNote: {
    borderLeftWidth: 3,
    borderRadius: RADII.sm,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 6,
    marginBottom: 8,
  },
  contextText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  paragraphs: {
    gap: 10,
  },
  paragraph: {
    fontFamily: FONTS.serifRegular,
    fontSize: 17,
    lineHeight: 26,
  },
  moreBtn: {
    alignSelf: 'flex-start',
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    borderWidth: 1,
  },
  moreText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
});
