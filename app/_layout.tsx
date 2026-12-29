import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  useFonts,
  EBGaramond_400Regular,
  EBGaramond_500Medium,
  EBGaramond_600SemiBold,
  EBGaramond_400Regular_Italic,
} from '@expo-google-fonts/eb-garamond';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { AppProvider, useApp } from '../src/context/AppContext';
import { FONTS } from '../src/theme/tokens';
import { subscribeDbLoadProgress } from '../src/db/driver';

function LibraryLoading() {
  const { colors } = useApp();
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => subscribeDbLoadProgress(setProgress), []);

  const pct = progress !== null ? Math.round(progress * 100) : null;

  return (
    <View style={[styles.center, { backgroundColor: colors.bg }]}>
      <Text style={[styles.loadingBrand, { color: colors.text }]}>Nepsis</Text>
      <ActivityIndicator size="small" color={colors.accent} />
      <Text style={[styles.loadingText, { color: colors.textMuted }]}>
        {pct !== null && pct < 100
          ? `Preparing the offline library… ${pct}%`
          : 'Preparing the offline library…'}
      </Text>
      {pct !== null && (
        <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: colors.accent, width: `${Math.max(4, pct)}%` },
            ]}
          />
        </View>
      )}
    </View>
  );
}

function RootNavigator() {
  const { ready, dbError, colors } = useApp();

  if (!ready) {
    return <LibraryLoading />;
  }

  if (dbError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg, padding: 24 }]}>
        <Text style={[styles.errorTitle, { color: colors.accent }]}>
          Database could not be opened
        </Text>
        <Text style={[styles.errorBody, { color: colors.textSecondary }]}>
          {dbError}
        </Text>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="search" options={{ presentation: 'modal' }} />
        <Stack.Screen name="prayer/[id]" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    EBGaramond_400Regular,
    EBGaramond_500Medium,
    EBGaramond_600SemiBold,
    EBGaramond_400Regular_Italic,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={[styles.center, { backgroundColor: '#FAF8F4' }]}>
        <ActivityIndicator size="large" color="#7A1F2B" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingBrand: {
    fontFamily: FONTS.serifSemiBold,
    fontSize: 34,
    marginBottom: 8,
  },
  progressTrack: {
    width: 180,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 4,
  },
  progressFill: {
    height: 4,
    borderRadius: 2,
  },
  loadingText: {
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
  },
  errorTitle: {
    fontFamily: FONTS.sansSemiBold,
    fontSize: 17,
    marginBottom: 4,
  },
  errorBody: {
    fontFamily: FONTS.sansRegular,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
