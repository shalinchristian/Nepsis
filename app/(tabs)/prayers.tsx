import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context/AppContext';
import { db, type Prayer, type PrayerCategory } from '../../src/db/database';
import { dateToSimple, getKeyForDate } from '../../src/calendar/orthodoxCalendar';
import { FONTS, RADII, SPACING } from '../../src/theme/tokens';
import { shortPrayerSource } from '../../src/utils/prayerSource';

const CATEGORIES: { key: PrayerCategory; label: string }[] = [
  { key: 'morning', label: 'Morning' },
  { key: 'evening', label: 'Evening' },
  { key: 'meals', label: 'Meals' },
  { key: 'general', label: 'General' },
  { key: 'communion', label: 'Communion' },
];

export default function PrayersScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ cat?: string }>();
  const {
    colors,
    userData,
    togglePrayerRuleItem,
    addPrayerRuleItem,
    removePrayerRuleItem,
  } = useApp();

  const [category, setCategory] = useState<PrayerCategory>('morning');
  const [prayers, setPrayers] = useState<Prayer[]>([]);
  const [availableCategories, setAvailableCategories] =
    useState<{ key: PrayerCategory; label: string }[]>(CATEGORIES);
  const [addingRule, setAddingRule] = useState(false);
  const [newRuleText, setNewRuleText] = useState('');

  useEffect(() => {
    if (
      params.cat &&
      CATEGORIES.some((c) => c.key === params.cat)
    ) {
      setCategory(params.cat as PrayerCategory);
    }
  }, [params.cat]);

  // Only show categories that actually contain prayers.
  useEffect(() => {
    let alive = true;
    Promise.all(
      CATEGORIES.map(async (c) => ({ ...c, count: (await db.getPrayersByCategory(c.key)).length }))
    ).then((rows) => {
      if (!alive) return;
      const nonEmpty = rows.filter((r) => r.count > 0).map(({ key, label }) => ({ key, label }));
      setAvailableCategories(nonEmpty);
      if (nonEmpty.length > 0 && !nonEmpty.some((c) => c.key === category)) {
        setCategory(nonEmpty[0].key);
      }
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let alive = true;
    db.getPrayersByCategory(category).then((rows) => {
      if (alive) setPrayers(rows);
    });
    return () => {
      alive = false;
    };
  }, [category]);

  const todayKey = useMemo(() => getKeyForDate(dateToSimple(new Date())), []);
  const completedIds = userData.prayerRuleCompleted[todayKey] ?? [];
  const totalRule = userData.prayerRuleItems.length;
  const completedCount = userData.prayerRuleItems.filter((i) =>
    completedIds.includes(i.id)
  ).length;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.kicker, { color: colors.accent }]}>PRAYER BOOK</Text>
          <Text style={[styles.heading, { color: colors.text }]}>Prayers & Rule</Text>
        </View>

        {/* Personal Prayer Rule Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.cardHeader}>
            <View>
              <Text style={[styles.cardKicker, { color: colors.textMuted }]}>
                DAILY PRAYER RULE
              </Text>
              <Text style={[styles.progressText, { color: colors.textSecondary }]}>
                {completedCount} of {totalRule} completed today
              </Text>
            </View>
            <Pressable
              onPress={() => setAddingRule((v) => !v)}
              hitSlop={8}
              style={[styles.addBtn, { backgroundColor: colors.surfaceSubtle }]}
            >
              <Ionicons
                name={addingRule ? 'close' : 'add'}
                size={18}
                color={colors.accent}
              />
            </Pressable>
          </View>

          {addingRule && (
            <View style={styles.addRow}>
              <TextInput
                value={newRuleText}
                onChangeText={setNewRuleText}
                placeholder="Add item to your rule..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.addInput,
                  {
                    backgroundColor: colors.bg,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
              <Pressable
                onPress={() => {
                  if (newRuleText.trim()) {
                    addPrayerRuleItem(newRuleText);
                    setNewRuleText('');
                    setAddingRule(false);
                  }
                }}
                style={[styles.saveRuleBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={[styles.saveRuleText, { color: colors.accentText }]}>
                  Add
                </Text>
              </Pressable>
            </View>
          )}

          <View style={styles.ruleList}>
            {userData.prayerRuleItems.map((item, idx) => {
              const checked = completedIds.includes(item.id);
              return (
                <View
                  key={item.id}
                  style={[
                    styles.ruleRow,
                    idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                  ]}
                >
                  <Pressable
                    onPress={() => togglePrayerRuleItem(todayKey, item.id)}
                    style={styles.ruleCheckArea}
                  >
                    <Ionicons
                      name={checked ? 'checkmark-circle' : 'ellipse-outline'}
                      size={22}
                      color={checked ? colors.fastFree : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.ruleTitle,
                        {
                          color: checked ? colors.textMuted : colors.text,
                          textDecorationLine: checked ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {item.title}
                    </Text>
                  </Pressable>
                  {item.id.startsWith('custom-') && (
                    <Pressable
                      onPress={() => removePrayerRuleItem(item.id)}
                      hitSlop={8}
                    >
                      <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Category Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catRow}
        >
          {availableCategories.map((c) => {
            const active = category === c.key;
            return (
              <Pressable
                key={c.key}
                onPress={() => setCategory(c.key)}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.catText,
                    { color: active ? colors.accentText : colors.textSecondary },
                  ]}
                >
                  {c.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Prayer List */}
        <View style={styles.prayerList}>
          {prayers.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => router.push({ pathname: '/prayer/[id]', params: { id: String(p.id) } })}
              style={[
                styles.prayerCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.prayerMeta}>
                <Text style={[styles.prayerTitle, { color: colors.text }]}>
                  {p.title}
                </Text>
                <Text
                  style={[styles.prayerExcerpt, { color: colors.textSecondary }]}
                  numberOfLines={2}
                >
                  {p.text.replace(/\n+/g, ' ')}
                </Text>
                <Text style={[styles.prayerSource, { color: colors.textMuted }]}>
                  {shortPrayerSource(p.source)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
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
    gap: 16,
  },
  header: {
    gap: 2,
  },
  kicker: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  heading: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 28,
    lineHeight: 34,
  },
  card: {
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardKicker: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.0,
  },
  progressText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    marginTop: 2,
  },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addRow: {
    flexDirection: 'row',
    gap: 8,
  },
  addInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    height: 40,
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
  },
  saveRuleBtn: {
    paddingHorizontal: 16,
    borderRadius: RADII.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveRuleText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  ruleList: {},
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    gap: 10,
  },
  ruleCheckArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ruleTitle: {
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  catRow: {
    gap: 8,
    paddingVertical: 2,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.full,
    borderWidth: 1,
  },
  catText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 13,
  },
  prayerList: {
    gap: 10,
  },
  prayerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  prayerMeta: {
    flex: 1,
    gap: 5,
  },
  prayerTitle: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 19,
    lineHeight: 24,
  },
  prayerExcerpt: {
    fontFamily: FONTS.serifRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  prayerSource: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 2,
  },
});
