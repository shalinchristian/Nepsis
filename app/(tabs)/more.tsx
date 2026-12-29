import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context/AppContext';
import { formatReminderTime } from '../../src/services/notifications';
import type { ThemeMode } from '../../src/theme/tokens';
import { FONTS, RADII, SPACING } from '../../src/theme/tokens';
import { formatChapterTitle } from '../../src/utils/psalmNumbering';
import { displayChapterTitle } from '../../src/utils/scriptureText';

export default function MoreScreen() {
  const router = useRouter();
  const { colors, userData, stats, updateSettings, setLastPosition } = useApp();
  const { settings, bookmarks, notes } = userData;
  const noteList = Object.values(notes).sort((a, b) => b.updatedAt - a.updatedAt);

  const stepReminder = (which: 'morningReminder' | 'eveningReminder', deltaMins: number) => {
    const cur = settings[which];
    let total = cur.hour * 60 + cur.minute + deltaMins;
    if (total < 0) total += 24 * 60;
    total %= 24 * 60;
    updateSettings({
      [which]: {
        ...cur,
        hour: Math.floor(total / 60),
        minute: total % 60,
      },
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.kicker, { color: colors.accent }]}>SETTINGS & STUDY</Text>
          <Text style={[styles.heading, { color: colors.text }]}>More</Text>
        </View>

        {/* Appearance */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>APPEARANCE</Text>
          <View
            style={[
              styles.segmentTrack,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
            ]}
          >
            {(
              [
                { key: 'system', label: 'System' },
                { key: 'light', label: 'Light' },
                { key: 'dark', label: 'Dark' },
              ] as { key: ThemeMode; label: string }[]
            ).map((opt) => {
              const active = settings.themeMode === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => updateSettings({ themeMode: opt.key })}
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
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textMuted, marginTop: 8 }]}>
            LITURGICAL CALENDAR
          </Text>
          <View
            style={[
              styles.segmentTrack,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
            ]}
          >
            {[
              { key: 'revised_julian' as const, label: 'Revised Julian (New)' },
              { key: 'julian' as const, label: 'Julian (Old)' },
            ].map((opt) => {
              const active = settings.calendarStyle === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => updateSettings({ calendarStyle: opt.key })}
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
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.textMuted, marginTop: 8 }]}>
            SCRIPTURE TEXT SIZE ({settings.fontSize}px)
          </Text>
          <View style={styles.fontControlRow}>
            <Pressable
              onPress={() =>
                updateSettings({ fontSize: Math.max(16, settings.fontSize - 2) })
              }
              style={[
                styles.stepBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.stepBtnText, { color: colors.text }]}>A-</Text>
            </Pressable>
            <Text
              style={[
                styles.fontPreview,
                { color: colors.text, fontSize: settings.fontSize },
              ]}
              numberOfLines={1}
            >
              In the beginning was the Word.
            </Text>
            <Pressable
              onPress={() =>
                updateSettings({ fontSize: Math.min(26, settings.fontSize + 2) })
              }
              style={[
                styles.stepBtn,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.stepBtnText, { color: colors.text }]}>A+</Text>
            </Pressable>
          </View>
        </View>

        {/* Local Prayer Reminders */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
            DAILY PRAYER REMINDERS
          </Text>

          {(
            [
              { key: 'morningReminder', label: 'Morning Prayer' },
              { key: 'eveningReminder', label: 'Evening Prayer' },
            ] as const
          ).map((row, idx) => {
            const r = settings[row.key];
            return (
              <View
                key={row.key}
                style={[
                  styles.reminderRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>
                    {row.label}
                  </Text>
                  <View style={styles.timeStepper}>
                    <Pressable
                      onPress={() => stepReminder(row.key, -15)}
                      hitSlop={6}
                      style={[styles.miniBtn, { backgroundColor: colors.surfaceSubtle }]}
                    >
                      <Ionicons name="remove" size={14} color={colors.textSecondary} />
                    </Pressable>
                    <Text style={[styles.timeText, { color: colors.accent }]}>
                      {formatReminderTime(r.hour, r.minute)}
                    </Text>
                    <Pressable
                      onPress={() => stepReminder(row.key, 15)}
                      hitSlop={6}
                      style={[styles.miniBtn, { backgroundColor: colors.surfaceSubtle }]}
                    >
                      <Ionicons name="add" size={14} color={colors.textSecondary} />
                    </Pressable>
                  </View>
                </View>
                <Switch
                  value={r.enabled}
                  onValueChange={(enabled) =>
                    updateSettings({ [row.key]: { ...r, enabled } })
                  }
                  trackColor={{ false: colors.borderStrong, true: colors.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>
            );
          })}

          {Platform.OS === 'web' && (
            <Text style={[styles.webNote, { color: colors.textMuted }]}>
              Local scheduled notifications run on Android and iOS builds.
            </Text>
          )}
        </View>

        {/* Bookmarks */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
              SAVED BOOKMARKS
            </Text>
            <Text style={[styles.countText, { color: colors.textMuted }]}>
              {bookmarks.length}
            </Text>
          </View>
          {bookmarks.length === 0 ? (
            <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
              Tap any verse in the Bible reader to bookmark it.
            </Text>
          ) : (
            bookmarks.slice(0, 8).map((b, idx) => (
              <Pressable
                key={b.id}
                onPress={() => {
                  setLastPosition({ bookCode: b.bookCode, chapter: b.chapter });
                  router.push('/(tabs)/bible');
                }}
                style={[
                  styles.savedRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                ]}
              >
                <Text style={[styles.savedRef, { color: colors.accent }]}>
                  {displayChapterTitle(b.bookName, b.chapter)}:{b.verse}
                </Text>
                <Text
                  style={[styles.savedExcerpt, { color: colors.textSecondary }]}
                  numberOfLines={2}
                >
                  {b.text}
                </Text>
              </Pressable>
            ))
          )}
        </View>

        {/* Personal Notes */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
              PERSONAL NOTES
            </Text>
            <Text style={[styles.countText, { color: colors.textMuted }]}>
              {noteList.length}
            </Text>
          </View>
          {noteList.length === 0 ? (
            <Text style={[styles.emptyHint, { color: colors.textSecondary }]}>
              Your verse reflections will appear here and stay stored privately on your
              device.
            </Text>
          ) : (
            noteList.slice(0, 8).map((n, idx) => (
              <Pressable
                key={n.id}
                onPress={() => {
                  setLastPosition({ bookCode: n.bookCode, chapter: n.chapter });
                  router.push('/(tabs)/bible');
                }}
                style={[
                  styles.savedRow,
                  idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                ]}
              >
                <Text style={[styles.savedRef, { color: colors.accent }]}>
                  {displayChapterTitle(n.bookName, n.chapter)}:{n.verse}
                </Text>
                <Text
                  style={[styles.savedExcerpt, { color: colors.text }]}
                  numberOfLines={3}
                >
                  {n.note}
                </Text>
              </Pressable>
            ))
          )}
        </View>

        {/* Offline Database & About */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>
            OFFLINE LIBRARY
          </Text>
          {stats && (
            <View style={styles.statsGrid}>
              {[
                { label: 'Books', value: stats.books },
                { label: 'Verses', value: stats.verses },
                { label: 'Commentaries', value: stats.commentaries },
                { label: 'Prayers', value: stats.prayers },
                { label: 'Feasts', value: stats.feasts },
                { label: 'Saints', value: stats.saints },
              ].map((s) => (
                <View
                  key={s.label}
                  style={[styles.statBox, { backgroundColor: colors.bg }]}
                >
                  <Text style={[styles.statVal, { color: colors.text }]}>
                    {s.value.toLocaleString()}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>
                    {s.label}
                  </Text>
                </View>
              ))}
            </View>
          )}
          <Text style={[styles.aboutText, { color: colors.textSecondary }]}>
            Nepsis runs 100% offline with no accounts, tracking, or servers. Scripture
            and St. John Chrysostom's homilies are sourced from verified public-domain editions.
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
    paddingBottom: 40,
    gap: 14,
  },
  header: { gap: 2 },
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
    gap: 10,
  },
  sectionTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.0,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: RADII.sm,
    alignItems: 'center',
  },
  segmentText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  fontControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 40,
    height: 36,
    borderRadius: RADII.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  fontPreview: {
    flex: 1,
    fontFamily: FONTS.serifRegular,
    textAlign: 'center',
  },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 12,
  },
  rowTitle: {
    fontFamily: FONTS.sansMedium,
    fontSize: 14,
    marginBottom: 4,
  },
  timeStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
    minWidth: 70,
    textAlign: 'center',
  },
  webNote: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countText: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  emptyHint: {
    fontFamily: FONTS.sansRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  savedRow: {
    paddingVertical: 8,
    gap: 3,
  },
  savedRef: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  savedExcerpt: {
    fontFamily: FONTS.serifRegular,
    fontSize: 15,
    lineHeight: 22,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statBox: {
    width: '31%',
    borderRadius: RADII.sm,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  statVal: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 15,
  },
  statLabel: {
    fontFamily: FONTS.sansRegular,
    fontSize: 11,
    marginTop: 2,
  },
  aboutText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
});
