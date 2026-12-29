import React, { useEffect, useMemo, useState } from 'react';
import {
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
import {
  dateToSimple,
  formatShortDate,
  formatSimpleDate,
  getLiturgicalDay,
  gregorianToJdn,
} from '../../src/calendar/orthodoxCalendar';
import { db, type FixedFeast, type Saint, type VerseOfDay } from '../../src/db/database';
import { FastingBadge } from '../../src/components/FastingBadge';
import { FONTS, RADII, SPACING } from '../../src/theme/tokens';
import { formatChapterTitle } from '../../src/utils/psalmNumbering';
import { displayChapterTitle, plainVerseText } from '../../src/utils/scriptureText';

export default function TodayScreen() {
  const router = useRouter();
  const { colors, userData, books, setLastPosition, updateSettings } = useApp();
  const style = userData.settings.calendarStyle;

  const today = useMemo(() => dateToSimple(new Date()), []);
  const dayInfo = useMemo(() => getLiturgicalDay(today, style), [today, style]);
  const daySeed = useMemo(
    () => gregorianToJdn(today.year, today.month, today.day),
    [today]
  );

  const [fixedFeasts, setFixedFeasts] = useState<FixedFeast[]>([]);
  const [saints, setSaints] = useState<Saint[]>([]);
  const [votd, setVotd] = useState<VerseOfDay | null>(null);
  const [showAllSaints, setShowAllSaints] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([
      db.getFixedFeasts(dayInfo.churchDate.month, dayInfo.churchDate.day),
      db.getSaints(dayInfo.churchDate.month, dayInfo.churchDate.day),
      db.getVerseOfTheDay(daySeed),
    ]).then(([feasts, daySaints, verse]) => {
      if (!alive) return;
      setFixedFeasts(feasts);
      setSaints(daySaints);
      setVotd(verse);
    });
    return () => {
      alive = false;
    };
  }, [dayInfo.churchDate.month, dayInfo.churchDate.day, daySeed]);

  const lastBook = books.find((b) => b.code === userData.lastPosition.bookCode);
  const weekdayNames = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
  ];
  const weekday = weekdayNames[dayInfo.dayOfWeek];

  const allFeasts: { name: string; rank: string }[] = [
    ...(dayInfo.moveableFeast
      ? [{ name: dayInfo.moveableFeast.name, rank: dayInfo.moveableFeast.rank }]
      : []),
    ...fixedFeasts.map((f) => ({ name: f.name, rank: f.rank })),
  ];

  const visibleSaints = showAllSaints ? saints : saints.slice(0, 4);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Masthead */}
        <View style={styles.masthead}>
          <View>
            <Text style={[styles.brandKicker, { color: colors.accent }]}>NEPSIS</Text>
            <Text style={[styles.dateHeading, { color: colors.text }]}>
              {weekday}, {formatShortDate(today)}
            </Text>
            <Text style={[styles.seasonSub, { color: colors.textSecondary }]}>
              {dayInfo.seasonName}
              {style === 'julian'
                ? `  ·  Old Cal. ${formatShortDate(dayInfo.churchDate)}`
                : ''}
            </Text>
          </View>

          <Pressable
            onPress={() =>
              updateSettings({
                calendarStyle: style === 'revised_julian' ? 'julian' : 'revised_julian',
              })
            }
            accessibilityRole="button"
            accessibilityLabel="Switch Old or New Calendar"
            style={[
              styles.calToggle,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.calToggleText, { color: colors.textSecondary }]}>
              {style === 'revised_julian' ? 'New Cal' : 'Old Cal'}
            </Text>
          </Pressable>
        </View>

        {/* Feast & Fasting Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.kicker, { color: colors.textMuted }]}>
              LITURGICAL DAY
            </Text>
            <Text style={[styles.churchDateMeta, { color: colors.textMuted }]}>
              {formatSimpleDate(dayInfo.churchDate)}
            </Text>
          </View>

          {allFeasts.length > 0 && (
            <View style={styles.feastList}>
              {allFeasts.map((f, idx) => {
                const isGreat = f.rank === 'great' || f.rank === 'pascha';
                return (
                  <View
                    key={idx}
                    style={[
                      styles.feastRow,
                      {
                        backgroundColor: isGreat ? colors.goldSoft : colors.accentSoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name={isGreat ? 'star' : 'bookmark'}
                      size={14}
                      color={isGreat ? colors.gold : colors.accent}
                    />
                    <Text
                      style={[
                        styles.feastName,
                        { color: isGreat ? colors.gold : colors.accent },
                      ]}
                    >
                      {f.name}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          <FastingBadge
            level={dayInfo.fastingLevel}
            label={dayInfo.fastingLabel}
            colors={colors}
          />
        </View>

        {/* Quick Prayer Actions */}
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => router.push({ pathname: '/(tabs)/prayers', params: { cat: 'morning' } })}
            style={[
              styles.quickCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.quickIconWrap, { backgroundColor: colors.goldSoft }]}>
              <Ionicons name="sunny-outline" size={20} color={colors.gold} />
            </View>
            <Text style={[styles.quickTitle, { color: colors.text }]}>Morning Prayers</Text>
            <Text style={[styles.quickSub, { color: colors.textMuted }]}>
              Trisagion & Rule
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.push({ pathname: '/(tabs)/prayers', params: { cat: 'evening' } })}
            style={[
              styles.quickCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.quickIconWrap, { backgroundColor: colors.accentSoft }]}>
              <Ionicons name="moon-outline" size={20} color={colors.accent} />
            </View>
            <Text style={[styles.quickTitle, { color: colors.text }]}>Evening Prayers</Text>
            <Text style={[styles.quickSub, { color: colors.textMuted }]}>
              Compline & Rest
            </Text>
          </Pressable>
        </View>

        {/* Verse of the Day */}
        {votd && (
          <Pressable
            onPress={() => {
              const vb = books.find((b) => b.id === votd.book_id);
              if (vb) setLastPosition({ bookCode: vb.code, chapter: votd.chapter });
              router.push('/(tabs)/bible');
            }}
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.cardHeaderRow}>
              <Text style={[styles.kicker, { color: colors.textMuted }]}>
                VERSE OF THE DAY
              </Text>
              <Ionicons name="arrow-forward" size={16} color={colors.textMuted} />
            </View>
            <Text style={[styles.votdText, { color: colors.text }]}>
              “{plainVerseText(votd.text)}”
            </Text>
            <Text style={[styles.votdRef, { color: colors.accent }]}>
              {displayChapterTitle(votd.book_name, votd.chapter)}:{votd.verse}
            </Text>
          </Pressable>
        )}

        {/* Saints of the Day */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.cardHeaderRow}>
            <Text style={[styles.kicker, { color: colors.textMuted }]}>
              SAINTS COMMEMORATED
            </Text>
            <Text style={[styles.countPill, { color: colors.textMuted }]}>
              {saints.length}
            </Text>
          </View>

          {saints.length === 0 ? (
            <Text style={[styles.emptySaints, { color: colors.textSecondary }]}>
              No saints listed for {formatShortDate(dayInfo.churchDate)} in the current
              database.
            </Text>
          ) : (
            <View style={styles.saintsList}>
              {visibleSaints.map((s, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.saintRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                  ]}
                >
                  <View style={[styles.saintDot, { backgroundColor: colors.gold }]} />
                  <Text style={[styles.saintName, { color: colors.text }]}>
                    {s.name}
                  </Text>
                </View>
              ))}
              {saints.length > 4 && (
                <Pressable
                  onPress={() => setShowAllSaints((v) => !v)}
                  style={styles.moreSaintsBtn}
                >
                  <Text style={[styles.moreSaintsText, { color: colors.accent }]}>
                    {showAllSaints ? 'Show fewer' : `Show all ${saints.length} saints`}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>

        {/* Continue Reading */}
        {lastBook && (
          <Pressable
            onPress={() => router.push('/(tabs)/bible')}
            style={[
              styles.continueCard,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
            ]}
          >
            <View style={styles.continueLeft}>
              <Ionicons name="book-outline" size={20} color={colors.accent} />
              <View>
                <Text style={[styles.kicker, { color: colors.textMuted }]}>
                  CONTINUE READING
                </Text>
                <Text style={[styles.continueTitle, { color: colors.text }]}>
                  {displayChapterTitle(lastBook.name, userData.lastPosition.chapter)}
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 32,
    gap: 14,
  },
  masthead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  brandKicker: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.8,
    marginBottom: 4,
  },
  dateHeading: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 28,
    lineHeight: 34,
  },
  seasonSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    marginTop: 2,
  },
  calToggle: {
    borderWidth: 1,
    borderRadius: RADII.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
    marginTop: 6,
  },
  calToggleText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kicker: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.0,
  },
  churchDateMeta: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  feastList: {
    gap: 8,
  },
  feastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADII.sm,
  },
  feastName: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 12,
  },
  quickCard: {
    flex: 1,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  quickIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  quickTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  quickSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
  },
  votdText: {
    fontFamily: FONTS.serifRegular,
    fontSize: 20,
    lineHeight: 31,
  },
  votdRef: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  countPill: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  emptySaints: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  saintsList: {
    gap: 0,
  },
  saintRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 9,
  },
  saintDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 7,
  },
  saintName: {
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  moreSaintsBtn: {
    paddingTop: 8,
  },
  moreSaintsText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  continueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADII.lg,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  continueLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  continueTitle: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 17,
    marginTop: 1,
  },
});
