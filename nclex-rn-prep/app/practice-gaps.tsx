import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { QuestionPrompt } from '@/components/QuestionPrompt';
import { SessionProgressBar } from '@/components/SessionProgressBar';
import { SurfaceCard } from '@/components/SurfaceCard';
import { useColorScheme } from '@/components/useColorScheme';
import { useProgress } from '@/context/ProgressContext';
import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { QUESTIONS } from '@/data/questions';
import {
  emptyAnswer,
  isAnswerComplete,
  scoreLocalAnswer,
  type QuestionAnswerValue,
} from '@/lib/questionAnswer';

export default function PracticeGapsScreen() {
  const { ids } = useLocalSearchParams<{ ids?: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const { recordAnswer } = useProgress();

  const queue = useMemo(() => {
    const list = (ids ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
    return list.map((id) => byId.get(id)).filter(Boolean) as typeof QUESTIONS;
  }, [ids]);

  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<QuestionAnswerValue>(emptyAnswer());
  const [submitted, setSubmitted] = useState(false);
  const [wasCorrect, setWasCorrect] = useState(false);

  const question = queue[index] ?? null;

  const reset = useCallback(() => {
    setAnswer(emptyAnswer());
    setSubmitted(false);
    setWasCorrect(false);
  }, []);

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

  const onNext = () => {
    if (index >= queue.length - 1) {
      router.replace('/(tabs)');
      return;
    }
    setIndex((i) => i + 1);
    reset();
  };

  if (queue.length === 0) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.textSecondary, padding: spacing.xl }}>
          No suggested questions available.
        </Text>
        <PrimaryButton label="Back" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.navy }]}>Gap practice</Text>
      <SessionProgressBar
        progress={(index + (submitted ? 1 : 0)) / queue.length}
        label={`Question ${index + 1} of ${queue.length}`}
      />

      {question ? (
        <SurfaceCard style={{ gap: spacing.md }}>
          <QuestionPrompt
            question={question}
            value={answer}
            onChange={setAnswer}
            disabled={submitted}
            reveal={submitted}
          />
        </SurfaceCard>
      ) : null}

      {submitted ? (
        <SurfaceCard
          style={{
            backgroundColor: wasCorrect ? colors.successBg : colors.errorBg,
            borderColor: wasCorrect ? colors.success : colors.error,
          }}
        >
          <Text style={{ color: wasCorrect ? colors.success : colors.error, fontWeight: '700' }}>
            {wasCorrect ? 'Correct' : 'Incorrect'}
          </Text>
          <Text style={{ color: colors.navy, ...typography.body }}>{question?.rationale}</Text>
        </SurfaceCard>
      ) : null}

      {!submitted ? (
        <PrimaryButton
          label="Check answer"
          onPress={onSubmit}
          disabled={!question || !isAnswerComplete(question.format, answer, question)}
        />
      ) : (
        <PrimaryButton
          label={index >= queue.length - 1 ? 'Finish' : 'Next'}
          onPress={onNext}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  content: { padding: spacing.xl, gap: spacing.md, paddingBottom: spacing.xxl },
  title: { ...typography.title },
});
