import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FilterChipRow } from '@/components/FilterChipRow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { QuestionPrompt } from '@/components/QuestionPrompt';
import { SessionProgressBar } from '@/components/SessionProgressBar';
import { SurfaceCard } from '@/components/SurfaceCard';
import { SystemChip } from '@/components/SystemChip';
import { useColorScheme } from '@/components/useColorScheme';
import { useProgress } from '@/context/ProgressContext';
import Colors from '@/constants/Colors';
import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  TOPIC_CATEGORIES,
  TOPIC_CATEGORY_LABELS,
} from '@/constants/topics';
import { radii, spacing, typography } from '@/constants/theme';
import { QUESTIONS } from '@/data/questions';
import {
  emptyAnswer,
  isAnswerComplete,
  scoreLocalAnswer,
  type QuestionAnswerValue,
} from '@/lib/questionAnswer';
import { analyzeSessionWeakness, saveWeaknessReport } from '@/lib/weaknessAnalysis';
import type { Difficulty, TopicCategory } from '@/types';

export default function PracticeScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const { recordAnswer, endSession, openSessionAttempts } = useProgress();

  const [categories, setCategories] = useState<TopicCategory[]>([]);
  const [difficulties, setDifficulties] = useState<Difficulty[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<QuestionAnswerValue>(emptyAnswer());
  const [submitted, setSubmitted] = useState(false);
  const [wasCorrect, setWasCorrect] = useState(false);

  const filtered = useMemo(() => {
    return QUESTIONS.filter((q) => {
      const catOk =
        categories.length === 0 || (q.category ? categories.includes(q.category) : false);
      const diffOk =
        difficulties.length === 0 || (q.difficulty ? difficulties.includes(q.difficulty) : false);
      return catOk && diffOk;
    });
  }, [categories, difficulties]);

  const question = filtered[index] ?? null;

  const progressLabel = useMemo(() => {
    if (filtered.length === 0) return 'No questions match filters';
    return `Question ${Math.min(index + 1, filtered.length)} of ${filtered.length}`;
  }, [filtered.length, index]);

  const resetSelection = useCallback(() => {
    setAnswer(emptyAnswer());
    setSubmitted(false);
    setWasCorrect(false);
  }, []);

  const onFiltersChange = useCallback(
    (nextCategories: TopicCategory[], nextDifficulties: Difficulty[]) => {
      setCategories(nextCategories);
      setDifficulties(nextDifficulties);
      setIndex(0);
      resetSelection();
    },
    [resetSelection]
  );

  const onSubmit = useCallback(async () => {
    if (!question || submitted) return;
    if (!isAnswerComplete(question.format, answer, question)) return;
    const correct = scoreLocalAnswer(question, answer);
    setWasCorrect(correct);
    setSubmitted(true);
    await recordAnswer({
      questionId: question.id,
      selectedIndex: answer.selectedIndex ?? answer.selectedIndexes[0] ?? 0,
      correct,
    });
  }, [answer, question, recordAnswer, submitted]);

  const onNext = useCallback(async () => {
    const isLast = index >= filtered.length - 1;
    if (isLast) {
      const answers = openSessionAttempts.map((a) => ({
        questionId: a.questionId,
        correct: a.correct,
      }));
      // Include the just-submitted final item if recordAnswer already appended it.
      const report = analyzeSessionWeakness({
        answers,
        bank: QUESTIONS,
        source: 'practice',
        sessionLabel: 'Practice session',
      });
      await saveWeaknessReport(report, AsyncStorage);
      await endSession();
      resetSelection();
      setIndex(0);
      router.push('/session-summary?source=practice');
      return;
    }
    setIndex((i) => i + 1);
    resetSelection();
  }, [endSession, filtered.length, index, openSessionAttempts, resetSelection]);

  const progressRatio =
    filtered.length === 0 ? 0 : (index + (submitted ? 1 : 0)) / filtered.length;

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <SurfaceCard style={{ gap: spacing.md }}>
        <Text style={[styles.filterTitle, { color: colors.navy }]}>Filters</Text>
        <FilterChipRow
          label="Category"
          chips={TOPIC_CATEGORIES.map((id) => ({ id, label: TOPIC_CATEGORY_LABELS[id] }))}
          selected={categories}
          onChange={(next) => onFiltersChange(next as TopicCategory[], difficulties)}
        />
        <FilterChipRow
          label="Difficulty"
          chips={DIFFICULTIES.map((id) => ({ id, label: DIFFICULTY_LABELS[id] }))}
          selected={difficulties}
          onChange={(next) => onFiltersChange(categories, next as Difficulty[])}
        />
      </SurfaceCard>

      {!question ? (
        <SurfaceCard>
          <Text style={[styles.stem, { color: colors.navy }]}>No matching questions</Text>
          <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>
            Clear a filter or choose another category/difficulty combination.
          </Text>
        </SurfaceCard>
      ) : (
        <>
          <View style={styles.topMeta}>
            <SessionProgressBar progress={progressRatio} label={progressLabel} />
            <View style={styles.metaChips}>
              <SystemChip system={question.system} />
              {question.category ? (
                <Text style={[styles.tag, { color: colors.tint, borderColor: colors.border }]}>
                  {TOPIC_CATEGORY_LABELS[question.category]}
                </Text>
              ) : null}
              {question.difficulty ? (
                <Text style={[styles.tag, { color: colors.navy, borderColor: colors.border }]}>
                  {DIFFICULTY_LABELS[question.difficulty]}
                </Text>
              ) : null}
            </View>
          </View>

          <SurfaceCard style={{ gap: spacing.md }}>
            <QuestionPrompt
              question={question}
              value={answer}
              onChange={setAnswer}
              disabled={submitted}
              reveal={submitted}
            />
          </SurfaceCard>

          {submitted ? (
            <SurfaceCard
              style={{
                backgroundColor: wasCorrect ? colors.successBg : colors.errorBg,
                borderColor: wasCorrect ? colors.success : colors.error,
              }}
            >
              <Text
                style={[
                  styles.rationaleTitle,
                  { color: wasCorrect ? colors.success : colors.error },
                ]}
              >
                {wasCorrect ? 'Correct' : 'Incorrect'}
              </Text>
              <Text style={[styles.rationaleBody, { color: colors.navy }]}>{question.rationale}</Text>
            </SurfaceCard>
          ) : null}

          <View style={styles.actions}>
            {!submitted ? (
              <PrimaryButton
                label="Check answer"
                onPress={onSubmit}
                disabled={!isAnswerComplete(question.format, answer, question)}
              />
            ) : (
              <PrimaryButton
                label={index >= filtered.length - 1 ? 'Finish & restart' : 'Next question'}
                onPress={onNext}
              />
            )}
            {openSessionAttempts.length > 0 ? (
              <Text style={[styles.sessionHint, { color: colors.textMuted }]}>
                Session answers: {openSessionAttempts.length}
              </Text>
            ) : null}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  filterTitle: { ...typography.heading },
  topMeta: {
    gap: spacing.sm,
  },
  metaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  tag: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },
  stem: {
    ...typography.body,
    fontSize: 17,
    lineHeight: 26,
    fontWeight: '600',
  },
  emptyBody: { ...typography.body, marginTop: spacing.sm },
  rationaleTitle: {
    fontWeight: '700',
    fontSize: 15,
    marginBottom: spacing.sm,
  },
  rationaleBody: {
    ...typography.body,
  },
  actions: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  sessionHint: {
    ...typography.caption,
    textAlign: 'center',
  },
});
