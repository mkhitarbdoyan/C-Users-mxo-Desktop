import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { WeaknessSummary } from '@/components/WeaknessSummary';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing } from '@/constants/theme';
import {
  loadWeaknessReport,
  type WeaknessReport,
} from '@/lib/weaknessAnalysis';

export default function SessionSummaryScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const params = useLocalSearchParams<{ source?: string }>();
  const [report, setReport] = useState<WeaknessReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadWeaknessReport(AsyncStorage)
      .then((r) => {
        if (cancelled) return;
        if (!r) setError('No session analysis found. Finish a practice or CAT session first.');
        else setReport(r);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load session analysis.');
      });
    return () => {
      cancelled = true;
    };
  }, [params.source]);

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.error, padding: spacing.xl }}>{error}</Text>
      </View>
    );
  }

  if (!report) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.tint} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <WeaknessSummary
        report={report}
        doneLabel="Back home"
        onDone={() => router.replace('/(tabs)')}
        onPracticeGaps={() => {
          const ids = report.suggested.map((q) => q.id).join(',');
          if (ids) {
            router.replace(`/practice-gaps?ids=${encodeURIComponent(ids)}`);
          } else {
            router.replace('/(tabs)/practice');
          }
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.xl, paddingBottom: spacing.xxl },
});
