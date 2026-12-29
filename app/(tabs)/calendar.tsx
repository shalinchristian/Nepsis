import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context/AppContext';
import {
  computePaschaGregorian,
  dateToSimple,
  formatShortDate,
  formatSimpleDate,
  getDaysInMonth,
  getLiturgicalDay,
  gregorianToJdn,
  dayOfWeekFromJdn,
  type SimpleDate,
} from '../../src/calendar/orthodoxCalendar';
import { db, type FixedFeast, type Saint } from '../../src/db/database';
import { FastingBadge } from '../../src/components/FastingBadge';
import { FONTS, RADII, SPACING } from '../../src/theme/tokens';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function CalendarScreen() {
  const { colors, userData } = useApp();
  const style = userData.settings.calendarStyle;
  const today = useMemo(() => dateToSimple(new Date()), []);

  const [viewYear, setViewYear] = useState(today.year);
  const [viewMonth, setViewMonth] = useState(today.month);
  const [selectedDate, setSelectedDate] = useState<SimpleDate>(today);

  const [selectedFeasts, setSelectedFeasts] = useState<FixedFeast[]>([]);
  const [selectedSaints, setSelectedSaints] = useState<Saint[]>([]);
  const [monthFeastMap, setMonthFeastMap] = useState<Record<string, FixedFeast[]>>({});

  // Precompute all cells for the displayed month
  const gridData = useMemo(() => {
    const daysInMonth = getDaysInMonth(viewYear, viewMonth);
    const firstDow = dayOfWeekFromJdn(gregorianToJdn(viewYear, viewMonth, 1));
    const cells: Array<
      | { empty: true; key: string }
      | {
          empty: false;
          key: string;
          date: SimpleDate;
          info: ReturnType<typeof getLiturgicalDay>;
        }
    > = [];

    for (let i = 0; i < firstDow; i++) {
      cells.push({ empty: true, key: `pad-${i}` });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const date: SimpleDate = { year: viewYear, month: viewMonth, day };
      cells.push({
        empty: false,
        key: `${viewYear}-${viewMonth}-${day}`,
        date,
        info: getLiturgicalDay(date, style),
      });
    }
    return cells;
  }, [viewYear, viewMonth, style]);

  // Load fixed feasts for church months intersecting this civil month
  useEffect(() => {
    const churchMonths = new Set<number>();
    for (const c of gridData) {
      if (!c.empty) churchMonths.add(c.info.churchDate.month);
    }
    let alive = true;
    Promise.all(Array.from(churchMonths).map((m) => db.getFixedFeastsForMonth(m))).then(
      (lists) => {
        if (!alive) return;
        const map: Record<string, FixedFeast[]> = {};
        for (const list of lists) {
          for (const f of list) {
            const k = `${f.month}-${f.day}`;
            if (!map[k]) map[k] = [];
            map[k].push(f);
          }
        }
        setMonthFeastMap(map);
      }
    );
    return () => {
      alive = false;
    };
  }, [gridData]);

  const selectedInfo = useMemo(
    () => getLiturgicalDay(selectedDate, style),
    [selectedDate, style]
  );

  useEffect(() => {
    let alive = true;
    Promise.all([
      db.getFixedFeasts(selectedInfo.churchDate.month, selectedInfo.churchDate.day),
      db.getSaints(selectedInfo.churchDate.month, selectedInfo.churchDate.day),
    ]).then(([feasts, saints]) => {
      if (!alive) return;
      setSelectedFeasts(feasts);
      setSelectedSaints(saints);
    });
    return () => {
      alive = false;
    };
  }, [selectedInfo.churchDate.month, selectedInfo.churchDate.day]);

  const pascha = useMemo(() => computePaschaGregorian(viewYear), [viewYear]);

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewYear(y);
    setViewMonth(m);
  };

  const isSame = (a: SimpleDate, b: SimpleDate) =>
    a.year === b.year && a.month === b.month && a.day === b.day;

  const getDotColor = (
    info: ReturnType<typeof getLiturgicalDay>,
    fixed: FixedFeast[]
  ): string | null => {
    if (
      info.moveableFeast?.rank === 'pascha' ||
      info.moveableFeast?.rank === 'great' ||
      fixed.some((f) => f.rank === 'great')
    ) {
      return colors.gold;
    }
    if (info.fastingLevel === 'strict') return colors.fastStrict;
    if (
      info.fastingLevel === 'wine_oil' ||
      info.fastingLevel === 'fish' ||
      info.fastingLevel === 'dairy'
    ) {
      return colors.fastModerate;
    }
    if (info.fastingLevel === 'fast_free') return colors.fastFree;
    return null;
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.kicker, { color: colors.accent }]}>
              {style === 'revised_julian' ? 'REVISED JULIAN (NEW)' : 'JULIAN (OLD)'}
            </Text>
            <Text style={[styles.heading, { color: colors.text }]}>
              {MONTH_NAMES[viewMonth - 1]} {viewYear}
            </Text>
          </View>
          <View style={styles.monthControls}>
            <Pressable
              onPress={() => {
                setViewYear(today.year);
                setViewMonth(today.month);
                setSelectedDate(today);
              }}
              style={[
                styles.todayBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.todayBtnText, { color: colors.textSecondary }]}>
                Today
              </Text>
            </Pressable>
            <Pressable
              onPress={() => shiftMonth(-1)}
              style={[
                styles.arrowBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              accessibilityLabel="Previous month"
            >
              <Ionicons name="chevron-back" size={18} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={() => shiftMonth(1)}
              style={[
                styles.arrowBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              accessibilityLabel="Next month"
            >
              <Ionicons name="chevron-forward" size={18} color={colors.text} />
            </Pressable>
          </View>
        </View>

        {/* Month Grid Card */}
        <View
          style={[
            styles.calendarCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.weekHeader}>
            {DAY_HEADERS.map((d, i) => (
              <Text
                key={i}
                style={[
                  styles.weekLabel,
                  { color: i === 0 ? colors.accent : colors.textMuted },
                ]}
              >
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {gridData.map((cell) => {
              if (cell.empty) {
                return <View key={cell.key} style={styles.dayCell} />;
              }
              const isSelected = isSame(cell.date, selectedDate);
              const isToday = isSame(cell.date, today);
              const fixedKey = `${cell.info.churchDate.month}-${cell.info.churchDate.day}`;
              const fixed = monthFeastMap[fixedKey] ?? [];
              const dotColor = getDotColor(cell.info, fixed);

              return (
                <Pressable
                  key={cell.key}
                  onPress={() => setSelectedDate(cell.date)}
                  style={[
                    styles.dayCell,
                    isSelected && { backgroundColor: colors.accent, borderRadius: 10 },
                    !isSelected &&
                      isToday && {
                        borderColor: colors.accent,
                        borderWidth: 1,
                        borderRadius: 10,
                      },
                  ]}
                >
                  <Text
                    style={[
                      styles.dayNum,
                      {
                        color: isSelected
                          ? colors.accentText
                          : cell.info.dayOfWeek === 0
                          ? colors.accent
                          : colors.text,
                      },
                    ]}
                  >
                    {cell.date.day}
                  </Text>
                  <View
                    style={[
                      styles.dayDot,
                      {
                        backgroundColor: dotColor
                          ? isSelected
                            ? colors.accentText
                            : dotColor
                          : 'transparent',
                      },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>

          {/* Compact Legend */}
          <View style={[styles.legend, { borderTopColor: colors.border }]}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.gold }]} />
              <Text style={[styles.legendText, { color: colors.textMuted }]}>
                Great Feast
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.fastStrict }]} />
              <Text style={[styles.legendText, { color: colors.textMuted }]}>
                Strict Fast
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.fastModerate }]} />
              <Text style={[styles.legendText, { color: colors.textMuted }]}>
                Wine / Fish
              </Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: colors.fastFree }]} />
              <Text style={[styles.legendText, { color: colors.textMuted }]}>
                Fast-Free
              </Text>
            </View>
          </View>
        </View>

        {/* Selected Day Details */}
        <View
          style={[
            styles.detailCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.detailHeader}>
            <Text style={[styles.detailDate, { color: colors.text }]}>
              {formatSimpleDate(selectedDate)}
            </Text>
            {style === 'julian' && (
              <Text style={[styles.detailSub, { color: colors.textMuted }]}>
                Church Date (Julian): {formatSimpleDate(selectedInfo.churchDate)}
              </Text>
            )}
            <Text style={[styles.detailSub, { color: colors.textSecondary }]}>
              {selectedInfo.seasonName}
            </Text>
          </View>

          <FastingBadge
            level={selectedInfo.fastingLevel}
            label={selectedInfo.fastingLabel}
            colors={colors}
          />

          {(selectedInfo.moveableFeast || selectedFeasts.length > 0) && (
            <View style={styles.feastGroup}>
              {selectedInfo.moveableFeast && (
                <Text style={[styles.feastItem, { color: colors.gold }]}>
                  • {selectedInfo.moveableFeast.name}
                </Text>
              )}
              {selectedFeasts.map((f, i) => (
                <Text
                  key={i}
                  style={[
                    styles.feastItem,
                    { color: f.rank === 'great' ? colors.gold : colors.accent },
                  ]}
                >
                  • {f.name}
                </Text>
              ))}
            </View>
          )}

          {selectedSaints.length > 0 && (
            <View style={[styles.saintsWrap, { borderTopColor: colors.border }]}>
              <Text style={[styles.kicker, { color: colors.textMuted }]}>SAINTS</Text>
              {selectedSaints.slice(0, 6).map((s, idx) => (
                <Text key={idx} style={[styles.saintLine, { color: colors.text }]}>
                  {s.name}
                </Text>
              ))}
            </View>
          )}
        </View>

        {/* Pascha Year Banner */}
        <View
          style={[
            styles.paschaBanner,
            { backgroundColor: colors.goldSoft, borderColor: colors.border },
          ]}
        >
          <Ionicons name="sunny-outline" size={18} color={colors.gold} />
          <Text style={[styles.paschaText, { color: colors.gold }]}>
            Orthodox Pascha {viewYear}: {formatShortDate(pascha)}, {pascha.year}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: 36,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  kicker: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.2,
  },
  heading: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 26,
    lineHeight: 32,
  },
  monthControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  todayBtn: {
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 10,
    height: 34,
    justifyContent: 'center',
  },
  todayBtnText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  arrowBtn: {
    width: 34,
    height: 34,
    borderWidth: 1,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  weekHeader: {
    flexDirection: 'row',
  },
  weekLabel: {
    width: '14.285%',
    textAlign: 'center',
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    paddingVertical: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dayNum: {
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
  },
  dayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 4,
    gap: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
  },
  detailCard: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  detailHeader: {
    gap: 2,
  },
  detailDate: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 21,
  },
  detailSub: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
  },
  feastGroup: {
    gap: 4,
  },
  feastItem: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
    lineHeight: 19,
  },
  saintsWrap: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 6,
  },
  saintLine: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  paschaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  paschaText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
});
