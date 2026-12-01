import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FilterChipRow } from '@/components/FilterChipRow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SurfaceCard } from '@/components/SurfaceCard';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  TOPIC_CATEGORIES,
  TOPIC_CATEGORY_LABELS,
} from '@/constants/topics';
import { spacing, typography } from '@/constants/theme';
import { startExam } from '@/lib/api/exams';
import type { Difficulty, TopicCategory } from '@/types';

export default function ExamLobbyScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<TopicCategory[]>([]);
  const [difficulties, setDifficulties] = useState<Difficulty[]>([]);

  const filters = {
    categories: categories.length ? categories : undefined,
    difficulties: difficulties.length ? difficulties : undefined,
  };

  const onStartStandard = async (questionCount: number, durationMinutes: number) => {
    setError(null);
    setBusy(true);
    try {
      const exam = await startExam({
        mode: 'standard',
        questionCount,
        durationMinutes,
        ...filters,
      });
      router.push(`/exam/${exam.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start exam');
    } finally {
      setBusy(false);
    }
  };

  const onStartCat = async () => {
    setError(null);
    setBusy(true);
    try {
      const exam = await startExam({
        mode: 'cat',
        durationMinutes: 30,
        catMinItems: 5,
        catMaxItems: 10,
        ...filters,
      });
      router.push(`/exam/${exam.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start CAT exam');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.navy }]}>Exam mode</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Timed practice with flagging, review, score reports, AI explanations, Next Gen item types,
        and an adaptive CAT simulator.
      </Text>

      <SurfaceCard style={{ gap: spacing.md }}>
        <Text style={[styles.cardTitle, { color: colors.navy }]}>Question filters</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          Optionally narrow the bank by clinical topic and difficulty before starting. Leave on All
          for a mixed set (includes Next Gen items when present).
        </Text>
        <FilterChipRow
          label="Category"
          chips={TOPIC_CATEGORIES.map((id) => ({ id, label: TOPIC_CATEGORY_LABELS[id] }))}
          selected={categories}
          onChange={(next) => setCategories(next as TopicCategory[])}
        />
        <FilterChipRow
          label="Difficulty"
          chips={DIFFICULTIES.map((id) => ({ id, label: DIFFICULTY_LABELS[id] }))}
          selected={difficulties}
          onChange={(next) => setDifficulties(next as Difficulty[])}
        />
      </SurfaceCard>

      <SurfaceCard style={{ gap: spacing.sm }}>
        <Text style={[styles.cardTitle, { color: colors.navy }]}>How it works</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          Standard exams use a fixed set with review before submit. CAT mode adapts difficulty after
          each answer and may stop early with an on-track / needs-improvement readiness signal. Next
          Gen formats include SATA, ordered response, bow-tie, matrix, and cloze.
        </Text>
      </SurfaceCard>

      <SurfaceCard style={{ gap: spacing.md }}>
        <Text style={[styles.cardTitle, { color: colors.navy }]}>Start a standard exam</Text>
        <PrimaryButton
          label={busy ? 'Starting…' : 'Quick exam — 10 Q · 20 min'}
          disabled={busy}
          onPress={() => onStartStandard(10, 20)}
        />
        <PrimaryButton
          label={busy ? 'Starting…' : 'Longer exam — 12 Q · 30 min'}
          variant="secondary"
          disabled={busy}
          onPress={() => onStartStandard(12, 30)}
        />
      </SurfaceCard>

      <SurfaceCard style={{ gap: spacing.md }}>
        <Text style={[styles.cardTitle, { color: colors.navy }]}>Computer adaptive (CAT)</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>
          Starts with a medium item, then selects easier or harder questions based on your
          performance. Stops between 5 and 10 items when the estimate is confident (or at the max).
        </Text>
        <PrimaryButton
          label={busy ? 'Starting…' : 'Start CAT — adaptive · up to 10 Q'}
          variant="secondary"
          disabled={busy}
          onPress={onStartCat}
        />
        {busy ? <ActivityIndicator color={colors.tint} /> : null}
        {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
      </SurfaceCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  title: { ...typography.title },
  subtitle: { ...typography.body, marginTop: -spacing.sm },
  cardTitle: { ...typography.heading },
  body: { ...typography.body },
  error: { ...typography.caption, fontWeight: '700' },
});
