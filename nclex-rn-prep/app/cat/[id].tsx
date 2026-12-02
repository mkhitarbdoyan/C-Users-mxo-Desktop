import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { QuestionPrompt } from '@/components/QuestionPrompt';
import { SessionProgressBar } from '@/components/SessionProgressBar';
import { SurfaceCard } from '@/components/SurfaceCard';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { radii, spacing, typography } from '@/constants/theme';
import { QUESTIONS } from '@/data/questions';
import {
  answerCat,
  endCat,
  getCat,
  type CatSessionView,
} from '@/lib/api/cat';
import {
  emptyAnswer,
  isAnswerComplete,
  type QuestionAnswerValue,
} from '@/lib/questionAnswer';
import { analyzeSessionWeakness, saveWeaknessReport } from '@/lib/weaknessAnalysis';
import type { CatSessionHistoryRecord } from '@/types';

export default function CatSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const [session, setSession] = useState<CatSessionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<QuestionAnswerValue>(emptyAnswer());
  const [flash, setFlash] = useState<{
    correct: boolean;
    theta: number;
    sem: number;
  } | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const s = await getCat(id);
    setSession(s);
    setAnswer(emptyAnswer());
  }, [id]);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : 'Failed to load CAT'));
  }, [load]);

  const progress = useMemo(() => {
    if (!session) return 0;
    return Math.min(1, session.itemsAdministered / session.maxItems);
  }, [session]);

  const minProgress = useMemo(() => {
    if (!session) return 0;
    return Math.min(1, session.itemsAdministered / session.minItems);
  }, [session]);

  const confidence = useMemo(() => {
    if (!session) return 0;
    // SEM starts ~1 and shrinks; map to a rough 0–1 confidence for the bar.
    return Math.max(0, Math.min(1, 1 - session.sem));
  }, [session]);

  const canSubmit = useMemo(() => {
    if (!session?.currentQuestion) return false;
    return isAnswerComplete(session.currentQuestion.format, answer, session.currentQuestion);
  }, [answer, session]);

  const openWeaknessFromHistory = useCallback(async (history: CatSessionHistoryRecord) => {
    const answers = (history.difficultyTrajectory ?? [])
      .filter((p) => p.correct != null)
      .map((p) => ({
        questionId: p.questionId,
        correct: Boolean(p.correct),
        category: p.category,
        system: p.system,
        format: p.format,
      }));
    const report = analyzeSessionWeakness({
      answers,
      bank: QUESTIONS,
      source: 'cat',
      sessionLabel: `CAT · ${history.prediction}`,
    });
    await saveWeaknessReport(report, AsyncStorage);
    router.push('/session-summary?source=cat');
  }, []);

  const onAnswer = async () => {
    if (!session?.currentQuestion || !canSubmit || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await answerCat(session.id, {
        questionId: session.currentQuestion.id,
        selectedIndex: answer.selectedIndex,
        selectedIndexes: answer.selectedIndexes.length ? answer.selectedIndexes : null,
        selectedCells: answer.selectedCells.length ? answer.selectedCells : null,
        blankSelections: answer.blankSelections.length ? answer.blankSelections : null,
      });
      setSession(next);
      setAnswer(emptyAnswer());
      if (next.lastAnswer) {
        setFlash({
          correct: next.lastAnswer.correct,
          theta: next.lastAnswer.theta,
          sem: next.lastAnswer.sem,
        });
      }
      if (next.status !== 'in_progress' && next.history && 'difficultyTrajectory' in next.history) {
        await openWeaknessFromHistory(next.history as CatSessionHistoryRecord);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit answer');
    } finally {
      setBusy(false);
    }
  };

  const onEnd = async () => {
    if (!session || busy) return;
    setBusy(true);
    try {
      const ended = await endCat(session.id);
      setSession(ended);
      if (ended.history && 'difficultyTrajectory' in ended.history) {
        await openWeaknessFromHistory(ended.history);
      } else {
        router.push('/session-summary?source=cat');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not end CAT');
    } finally {
      setBusy(false);
    }
  };

  if (error && !session) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.error }}>{error}</Text>
      </View>
    );
  }

  if (!session) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.tint} />
      </View>
    );
  }

  const q = session.currentQuestion;
  const done = session.status !== 'in_progress';
  const pastMin = session.itemsAdministered >= session.minItems;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.navy }]}>CAT practice</Text>
      <Text style={[styles.support, { color: colors.textSecondary }]}>
        Difficulty adapts after each answer. The session can stop once your ability estimate is
        stable.
      </Text>

      <SurfaceCard style={{ gap: spacing.md }}>
        <SessionProgressBar
          progress={progress}
          label={`Items ${session.itemsAdministered} / ${session.maxItems}`}
          trailing={`${session.correctCount} correct`}
        />
        <SessionProgressBar
          progress={minProgress}
          label={pastMin ? 'Minimum items reached' : `Until early stop eligible`}
          trailing={`${Math.min(session.itemsAdministered, session.minItems)} / ${session.minItems}`}
          tone={pastMin ? 'success' : 'tint'}
        />
        <SessionProgressBar
          progress={confidence}
          label="Estimate stability"
          trailing={`θ ${session.theta.toFixed(2)} · SEM ${session.sem.toFixed(2)}`}
          tone={confidence > 0.55 ? 'success' : 'warning'}
        />
        <View style={styles.statRow}>
          <StatPill
            label="Prediction"
            value={session.prediction}
            colors={colors}
            emphasize={done}
          />
          <StatPill label="Pass cut" value={session.passCut.toFixed(1)} colors={colors} />
        </View>
      </SurfaceCard>

      {flash && !done ? (
        <View
          style={[
            styles.flashBanner,
            {
              backgroundColor: flash.correct ? colors.successBg : colors.errorBg,
              borderColor: flash.correct ? colors.success : colors.error,
            },
          ]}
        >
          <Text
            style={{
              color: flash.correct ? colors.success : colors.error,
              fontWeight: '700',
            }}
          >
            {flash.correct ? 'Correct' : 'Incorrect'}
          </Text>
          <Text style={{ color: colors.navy, ...typography.caption }}>
            Updated ability θ={flash.theta.toFixed(2)} · SEM={flash.sem.toFixed(2)}
          </Text>
        </View>
      ) : null}

      {done ? (
        <SurfaceCard style={{ gap: spacing.md }}>
          <Text style={[styles.heading, { color: colors.navy }]}>Session complete</Text>
          <Text style={{ color: colors.textSecondary, ...typography.body }}>
            Prediction: {session.prediction.toUpperCase()}
            {session.stopReason ? ` · Stopped: ${session.stopReason.replace(/_/g, ' ')}` : ''}
          </Text>
          <Text style={{ color: colors.textMuted, ...typography.caption }}>
            Final θ {session.theta.toFixed(2)} · SEM {session.sem.toFixed(2)} ·{' '}
            {session.itemsAdministered} items · {session.correctCount} correct
          </Text>
          <PrimaryButton
            label="View weakness analysis"
            onPress={() => router.push('/session-summary?source=cat')}
          />
          <PrimaryButton
            label="Back to exam lobby"
            variant="secondary"
            onPress={() => router.replace('/(tabs)/exam')}
          />
        </SurfaceCard>
      ) : q ? (
        <SurfaceCard style={{ gap: spacing.md }}>
          <Text style={[styles.itemMeta, { color: colors.textMuted }]}>
            {(q.difficulty ?? 'medium').toUpperCase()} difficulty
          </Text>
          <QuestionPrompt question={q} value={answer} onChange={setAnswer} disabled={busy} />
          <PrimaryButton
            label={busy ? 'Scoring…' : 'Submit & next'}
            disabled={busy || !canSubmit}
            onPress={onAnswer}
          />
          <PrimaryButton label="End CAT early" variant="secondary" disabled={busy} onPress={onEnd} />
        </SurfaceCard>
      ) : (
        <Text style={{ color: colors.textSecondary }}>No current item.</Text>
      )}

      {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}
    </ScrollView>
  );
}

function StatPill({
  label,
  value,
  colors,
  emphasize = false,
}: {
  label: string;
  value: string;
  colors: (typeof Colors)['light'];
  emphasize?: boolean;
}) {
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: emphasize ? colors.accentSoft : colors.backgroundWash,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.pillLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[styles.pillValue, { color: colors.navy }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { padding: spacing.xl, gap: spacing.md, paddingBottom: spacing.xxl },
  title: { ...typography.title },
  support: { ...typography.body, marginTop: -spacing.xs },
  heading: { ...typography.heading },
  itemMeta: { ...typography.caption, fontWeight: '700', letterSpacing: 0.4 },
  statRow: { flexDirection: 'row', gap: spacing.sm },
  pill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 2,
  },
  pillLabel: { ...typography.caption, fontWeight: '600' },
  pillValue: { fontWeight: '700', fontSize: 15, textTransform: 'capitalize' },
  flashBanner: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
});
