import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../src/context/AppContext';
import { db, type Prayer } from '../../src/db/database';
import { speakText, stopSpeaking } from '../../src/services/speech';
import { FONTS, RADII, SPACING } from '../../src/theme/tokens';

export default function PrayerDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, userData, updateSettings } = useApp();

  const [prayer, setPrayer] = useState<Prayer | null>(null);
  const [loading, setLoading] = useState(true);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const numId = Number(id);
    if (!Number.isFinite(numId)) {
      setLoading(false);
      return;
    }
    let alive = true;
    db.getPrayerById(numId)
      .then((row) => {
        if (alive) setPrayer(row);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      stopSpeaking();
    };
  }, [id]);

  const fontSize = userData.settings.fontSize;
  const lineHeight = Math.round(fontSize * 1.65);

  const toggleSpeak = () => {
    if (!prayer) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    speakText(`${prayer.title}. ${prayer.text}`, () => setSpeaking(false));
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bg }]} edges={['top']}>
      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={20} color={colors.accent} />
          <Text style={[styles.backText, { color: colors.accent }]}>Prayers</Text>
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            onPress={() => updateSettings({ fontSize: Math.max(16, fontSize - 2) })}
            style={styles.iconBtn}
          >
            <Text style={[styles.fontBtn, { color: colors.textSecondary }]}>A-</Text>
          </Pressable>
          <Pressable
            onPress={() => updateSettings({ fontSize: Math.min(26, fontSize + 2) })}
            style={styles.iconBtn}
          >
            <Text style={[styles.fontBtn, { color: colors.textSecondary }]}>A+</Text>
          </Pressable>
          <Pressable
            onPress={toggleSpeak}
            style={[
              styles.speakBtn,
              {
                backgroundColor: speaking ? colors.accent : colors.surfaceSubtle,
              },
            ]}
          >
            <Ionicons
              name={speaking ? 'stop-outline' : 'volume-medium-outline'}
              size={16}
              color={speaking ? colors.accentText : colors.text}
            />
            <Text
              style={[
                styles.speakLabel,
                { color: speaking ? colors.accentText : colors.text },
              ]}
            >
              {speaking ? 'Stop' : 'Listen'}
            </Text>
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
        </View>
      ) : !prayer ? (
        <View style={styles.center}>
          <Text style={[styles.missing, { color: colors.textSecondary }]}>
            Prayer not found.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.catKicker, { color: colors.accent }]}>
            {prayer.category.toUpperCase()}
          </Text>
          <Text style={[styles.title, { color: colors.text }]}>{prayer.title}</Text>
          <View style={[styles.ruleLine, { backgroundColor: colors.border }]} />
          {prayer.text.split(/\n\n+/).map((para, idx) => (
            <Text
              key={idx}
              style={[styles.paragraph, { color: colors.text, fontSize, lineHeight }]}
            >
              {para.trim()}
            </Text>
          ))}
          <Text style={[styles.source, { color: colors.textMuted }]}>
            Source: {prayer.source}
          </Text>
        </ScrollView>
      )}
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
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  backText: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  fontBtn: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 13,
  },
  speakBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.full,
  },
  speakLabel: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missing: {
    fontFamily: FONTS.sansRegular,
    fontSize: 15,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: 48,
    gap: 14,
  },
  catKicker: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  title: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 28,
    lineHeight: 34,
  },
  ruleLine: {
    height: 1,
    marginVertical: 4,
  },
  paragraph: {
    fontFamily: FONTS.serifRegular,
  },
  source: {
    fontFamily: FONTS.sansRegular,
    fontSize: 12,
    marginTop: 12,
  },
});
