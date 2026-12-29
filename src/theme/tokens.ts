export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceSubtle: string;
  border: string;
  borderStrong: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  gold: string;
  goldSoft: string;
  fastStrict: string;
  fastStrictSoft: string;
  fastModerate: string;
  fastModerateSoft: string;
  fastFree: string;
  fastFreeSoft: string;
  highlightGold: string;
  highlightBurgundy: string;
  highlightSage: string;
  tabBarBg: string;
  tabBarBorder: string;
  isDark: boolean;
}

export const LIGHT_COLORS: ThemeColors = {
  bg: '#FAF8F4',
  surface: '#FFFFFF',
  surfaceSubtle: '#F2EEE6',
  border: '#E8E2D7',
  borderStrong: '#D5CDC0',
  text: '#1A1816',
  textSecondary: '#595249',
  textMuted: '#8B8378',
  accent: '#7A1F2B',
  accentSoft: '#F5E9EB',
  accentText: '#FFFFFF',
  gold: '#96702D',
  goldSoft: '#F6EFE0',
  fastStrict: '#5C476B',
  fastStrictSoft: '#F0EBF4',
  fastModerate: '#8A5A2B',
  fastModerateSoft: '#F5ECE2',
  fastFree: '#2E6655',
  fastFreeSoft: '#E6F1ED',
  highlightGold: '#F5E8C7',
  highlightBurgundy: '#F3D9DD',
  highlightSage: '#DCECE5',
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E8E2D7',
  isDark: false,
};

export const DARK_COLORS: ThemeColors = {
  bg: '#121110',
  surface: '#1C1A18',
  surfaceSubtle: '#25221F',
  border: '#2D2925',
  borderStrong: '#3E3933',
  text: '#F2EDE4',
  textSecondary: '#AEA599',
  textMuted: '#787066',
  accent: '#C85563',
  accentSoft: '#301B1E',
  accentText: '#FFFFFF',
  gold: '#D4AB5E',
  goldSoft: '#2C2416',
  fastStrict: '#AD94C2',
  fastStrictSoft: '#282130',
  fastModerate: '#CFA06E',
  fastModerateSoft: '#2C231A',
  fastFree: '#6BB099',
  fastFreeSoft: '#192924',
  highlightGold: '#3B311B',
  highlightBurgundy: '#3B1E23',
  highlightSage: '#1D332B',
  tabBarBg: '#171514',
  tabBarBorder: '#2D2925',
  isDark: true,
};

export const FONTS = {
  serifRegular: 'EBGaramond_400Regular',
  serifMedium: 'EBGaramond_500Medium',
  serifSemiBold: 'EBGaramond_600SemiBold',
  serifItalic: 'EBGaramond_400Regular_Italic',
  sansRegular: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemiBold: 'Inter_600SemiBold',
  sansBold: 'Inter_700Bold',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;
