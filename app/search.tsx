import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../src/context/AppContext';
import { db, type SearchHit } from '../src/db/database';
import { FONTS, RADII, SPACING } from '../src/theme/tokens';
import { formatChapterTitle } from '../src/utils/psalmNumbering';
import { displayChapterTitle } from '../src/utils/scriptureText';
import { VerseText } from '../src/components/VerseText';
import { ezraNehemiahLabel, isEzraNehemiah } from '../src/utils/scriptureText';

export default function SearchScreen() {
  const router = useRouter();
  const { colors, books, setLastPosition } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchHit[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      setSearching(true);
      db.searchVerses(trimmed, 60)
        .then((rows) => {
          if (alive) setResults(rows);
        })
        .finally(() => {
          if (alive) setSearching(false);
        });
    }, 180);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View
        style={[
          styles.header,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.inputWrap,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search scripture (e.g. mercy, light, shepherd)..."
            placeholderTextColor={colors.textMuted}
            autoFocus
            returnKeyType="search"
            style={[styles.input, { color: colors.text }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as Record<string, string>) : null]}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          )}
        </View>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.cancelBtn}>
          <Text style={[styles.cancelText, { color: colors.accent }]}>Done</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {query.trim().length < 2 ? (
          <View style={styles.emptyWrap}>
            <Ionicons name="search-outline" size={32} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              Full-Text Scripture Search
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Search offline across the Old and New Testaments. Type at least two letters.
            </Text>
          </View>
        ) : searching ? (
          <ActivityIndicator color={colors.accent} style={{ marginTop: 32 }} />
        ) : results.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No verses found</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              Try another word or shorter phrase.
            </Text>
          </View>
        ) : (
          <>
            <Text style={[styles.resultCount, { color: colors.textMuted }]}>
              {results.length} {results.length === 1 ? 'RESULT' : 'RESULTS'}
            </Text>
            {results.map((hit, idx) => (
              <Pressable
                key={`${hit.book_id}-${hit.chapter}-${hit.verse}-${idx}`}
                onPress={() => {
                  const hb = books.find((b) => b.id === hit.book_id);
                  if (hb) setLastPosition({ bookCode: hb.code, chapter: hit.chapter });
                  router.back();
                }}
                style={[
                  styles.hitCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.hitRef, { color: colors.accent }]}>
                  {displayChapterTitle(hit.book_name, hit.chapter)}
                  :{hit.verse}
                </Text>
                <VerseText
                  text={hit.text}
                  markerColor={colors.gold}
                  numberOfLines={5}
                  style={[styles.hitText, { color: colors.text }]}
                />
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 40,
    gap: 8,
  },
  input: {
    flex: 1,
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
  },
  cancelBtn: {
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  cancelText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  content: {
    padding: SPACING.lg,
    gap: 10,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 16,
  },
  emptySub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  resultCount: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.0,
    marginBottom: 4,
  },
  hitCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  hitRef: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  hitText: {
    fontFamily: FONTS.serifRegular,
    fontSize: 17,
    lineHeight: 25,
  },
});
