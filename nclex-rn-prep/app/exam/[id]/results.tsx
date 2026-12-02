import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { QuestionImage } from '@/components/QuestionImage';
import { SurfaceCard } from '@/components/SurfaceCard';
import { WeaknessSummary } from '@/components/WeaknessSummary';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { NURSING_SYSTEM_LABELS } from '@/constants/nursingSystems';
import { spacing, typography } from '@/constants/theme';
import { QUESTIONS } from '@/data/questions';
import { endExam, type ExamReport } from '@/lib/api/exams';
import { analyzeSessionWeakness, saveWeaknessReport } from '@/lib/weaknessAnalysis';
import type { NursingSystem } from '@/types';

export default function ExamResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const [report, setReport] = useState<ExamReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    endExam(id)
      .then(async (r) => {
        setReport(r);
        const weakness = analyzeSessionWeakness({
          answers: r.items
            .filter((i) => i.selectedIndex != null)
            .map((i) => ({
              questionId: i.questionId,
              correct: i.correct,
              category: i.question.category,
              system: i.question.system,
              format: i.question.format,
            })),
          bank: QUESTIONS,
          source: 'exam',
          sessionLabel: 'Timed exam',
        });
        await saveWeaknessReport(weakness, AsyncStorage);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load report'));
  }, [id]);

  const weakness = useMemo(() => {
    if (!report) return null;
    return analyzeSessionWeakness({
      answers: report.items
        .filter((i) => i.selectedIndex != null)
        .map((i) => ({
          questionId: i.questionId,
          correct: i.correct,
          category: i.question.category,
          system: i.question.system,
          format: i.question.format,
        })),
      bank: QUESTIONS,
      source: 'exam',
      sessionLabel: 'Timed exam',
    });
  }, [report]);

  if (error) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.error }}>{error}</Text>
      </View>
    );
  }

  if (!report || !weakness) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.tint} />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.navy }]}>Exam score report</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Submitted {new Date(report.submittedAt).toLocaleString()}
      </Text>

      <SurfaceCard>
        <Text style={[styles.score, { color: colors.navy }]}>
          {report.scoreCorrect}/{report.scoreTotal} · {report.percent}%
        </Text>
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          Unanswered {report.unansweredCount} · Flagged {report.flaggedCount}
        </Text>
      </SurfaceCard>

      <WeaknessSummary
        report={weakness}
        doneLabel="Back to exam lobby"
        onDone={() => router.replace('/(tabs)/exam')}
        onPracticeGaps={() => {
          const ids = weakness.suggested.map((q) => q.id).join(',');
          if (ids) router.push(`/practice-gaps?ids=${encodeURIComponent(ids)}`);
          else router.push('/(tabs)/practice');
        }}
      />

      <Text style={[styles.section, { color: colors.navy }]}>By nursing system</Text>
      {Object.entries(report.bySystem).map(([system, stats]) => (
        <SurfaceCard key={system}>
          <Text style={[styles.rowTitle, { color: colors.navy }]}>
            {NURSING_SYSTEM_LABELS[system as NursingSystem] ?? system}
          </Text>
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {stats.correct}/{stats.total} correct
          </Text>
        </SurfaceCard>
      ))}

      <Text style={[styles.section, { color: colors.navy }]}>Item review</Text>
      {report.items.map((item) => (
        <SurfaceCard key={item.questionId} style={{ gap: spacing.sm }}>
          <Text style={[styles.rowTitle, { color: colors.navy }]}>
            Q{item.orderIndex + 1} · {item.correct ? 'Correct' : 'Incorrect'}
          </Text>
          <Text style={[styles.meta, { color: colors.textSecondary }]}>{item.question.stem}</Text>
          <QuestionImage uri={item.question.imageUrl} />
          {item.question.rationale ? (
            <Text style={[styles.meta, { color: colors.navy }]}>
              Rationale: {item.question.rationale}
            </Text>
          ) : null}
          {item.aiExplanation ? (
            <Text style={[styles.meta, { color: colors.navy }]}>AI: {item.aiExplanation}</Text>
          ) : null}
        </SurfaceCard>
      ))}

      <PrimaryButton label="Home" variant="ghost" onPress={() => router.replace('/(tabs)')} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.title },
  subtitle: { ...typography.caption },
  score: { fontSize: 28, fontWeight: '700' },
  meta: { ...typography.body },
  section: { ...typography.heading, marginTop: spacing.sm },
  rowTitle: { fontWeight: '700', fontSize: 15 },
});
