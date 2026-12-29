import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { FastingLevel } from '../calendar/orthodoxCalendar';
import { FONTS, RADII, type ThemeColors } from '../theme/tokens';

interface Props {
  level: FastingLevel;
  label: string;
  colors: ThemeColors;
}

export function FastingBadge({ level, label, colors }: Props) {
  let bg = colors.surfaceSubtle;
  let fg = colors.textSecondary;
  let icon: keyof typeof Ionicons.glyphMap = 'ellipse-outline';

  switch (level) {
    case 'fast_free':
      bg = colors.fastFreeSoft;
      fg = colors.fastFree;
      icon = 'sunny-outline';
      break;
    case 'strict':
      bg = colors.fastStrictSoft;
      fg = colors.fastStrict;
      icon = 'leaf-outline';
      break;
    case 'wine_oil':
    case 'fish':
    case 'dairy':
      bg = colors.fastModerateSoft;
      fg = colors.fastModerate;
      icon = 'water-outline';
      break;
    case 'no_fast':
      bg = colors.surfaceSubtle;
      fg = colors.textSecondary;
      icon = 'checkmark-circle-outline';
      break;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={14} color={fg} />
      <Text style={[styles.text, { color: fg }]} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.full,
  },
  text: {
    fontFamily: FONTS.sansMedium,
    fontSize: 12,
    lineHeight: 16,
  },
});
