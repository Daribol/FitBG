import { Redirect } from 'expo-router';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { useFitnessStore } from '../src/store/useFitnessStore';
import { COLORS, SPACING } from '../src/theme/colors';

export default function IndexGate() {
  const hasHydrated = useFitnessStore((s) => s._hasHydrated);
  const onboardingCompleted = useFitnessStore(
    (s) => s.profile.onboardingCompleted
  );

  if (!hasHydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={COLORS.accent} />
        <Text style={styles.text}>Зареждане на профила...</Text>
      </View>
    );
  }

  if (!onboardingCompleted) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(tabs)" />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.md,
  },
  text: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
});
