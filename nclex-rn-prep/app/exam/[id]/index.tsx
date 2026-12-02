import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ExamNavStrip } from '@/components/ExamNavStrip';
import { PrimaryButton } from '@/components/PrimaryButton';
import { QuestionImage } from '@/components/QuestionImage';
import { QuestionPrompt } from '@/components/QuestionPrompt';
import { SessionProgressBar } from '@/components/SessionProgressBar';
import { SurfaceCard } from '@/components/SurfaceCard';
import { SystemChip } from '@/components/SystemChip';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import {
  explainExamAnswer,
  getExam,
  setExamFlag,
  submitExamAnswer,
  type ExamSessionView,
} from '@/lib/api/exams';
import { emptyAnswer, type QuestionAnswerValue } from '@/lib/questionAnswer';

function formatRemaining(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function ExamSessionScreen() {
  const { id, q } = useLocalSearchParams<{ id: string; q?: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme];

  const [exam, setExam] = useState<ExamSessionView | null>(null);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<QuestionAnswerValue>(emptyAnswer());
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explanationImageUrl, setExplanationImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getExam(id);
    setExam(data);
    setRemaining(data.remainingSec);
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await load();
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load exam');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    if (q == null || q === '') return;
    const next = Number(Array.isArray(q) ? q[0] : q);
    if (!Number.isFinite(next) || next < 0) return;
    setIndex(next);
  }, [q]);

  useEffect(() => {
    if (!exam?.items.length) return;
    setIndex((current) => Math.min(current, exam.items.length - 1));
  }, [exam?.items.length]);

  useEffect(() => {
    if (!exam || exam.status !== 'in_progress') return;
    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          router.replace(`/exam/${id}/results`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [exam, id]);

  const item = exam?.items[index];

  useEffect(() => {
    if (!item) return;
    setAnswer({
      ...emptyAnswer(),
      selectedIndex: item.selectedIndex,
      selectedIndexes: item.selectedIndex != null ? [item.selectedIndex] : [],
    });
    setExplanation(item.aiExplanation);
    setExplanationImageUrl(item.question.imageUrl ?? null);
  }, [item?.questionId]);

  const answeredCount = useMemo(
    () => exam?.items.filter((i) => i.selectedIndex != null).length ?? 0,
    [exam]
  );

  const navItems = useMemo(
    () =>
      (exam?.items ?? []).map((i) => ({
        orderIndex: i.orderIndex,
        answered: i.selectedIndex != null,
        flagged: i.flagged,
      })),
    [exam]
  );

  const onSave = async () => {
    if (!exam || !item || busy || answer.selectedIndex == null) return;
    // Fixed exams currently persist a single selectedIndex (0–3).
    if (answer.selectedIndex < 0 || answer.selectedIndex > 3) {
      setError('This exam mode supports standard 4-option answers. Try CAT for NGN formats.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await submitExamAnswer(exam.id, {
        questionId: item.questionId,
        selectedIndex: answer.selectedIndex,
        flagged: item.flagged,
      });
      const explained = await explainExamAnswer(exam.id, item.questionId);
      setExplanation(explained.explanation);
      setExplanationImageUrl(explained.imageUrl ?? item.question.imageUrl ?? null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save answer');
    } finally {
      setBusy(false);
    }
  };

  const onToggleFlag = async () => {
    if (!exam || !item || busy) return;
    setBusy(true);
    try {
      await setExamFlag(exam.id, { questionId: item.questionId, flagged: !item.flagged });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update flag');
    } finally {
      setBusy(false);
    }
  };

  if (error && !exam) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.error }}>{error}</Text>
      </View>
    );
  }

  if (!exam || !item) {
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.tint} />
      </View>
    );
  }

  const progress = exam.items.length ? answeredCount / exam.items.length : 0;

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <SessionProgressBar
        progress={progress}
        label={`Question ${index + 1} of ${exam.items.length}`}
        trailing={formatRemaining(remaining)}
        tone={remaining < 60 ? 'warning' : 'tint'}
      />

      <ExamNavStrip items={navItems} currentIndex={index} onJump={setIndex} />

      <View style={styles.metaRow}>
        <SystemChip system={item.question.system} />
        <Text style={[styles.answeredMeta, { color: colors.textMuted }]}>
          {answeredCount}/{exam.items.length} answered
          {exam.review.flagged.length ? ` · ${exam.review.flagged.length} flagged` : ''}
        </Text>
      </View>

      <SurfaceCard style={{ gap: spacing.md }}>
        <QuestionPrompt
          question={item.question}
          value={answer}
          onChange={setAnswer}
          disabled={busy}
          showStem
        />
      </SurfaceCard>

      <QuestionImage uri={item.question.imageUrl} caption="Clinical image for this item" />

      {explanation ? (
        <SurfaceCard style={{ backgroundColor: colors.backgroundWash, gap: spacing.md }}>
          <Text style={[styles.explainTitle, { color: colors.tint }]}>Explanation</Text>
          <QuestionImage uri={explanationImageUrl} caption="Image referenced in explanation" />
          <Text style={[styles.explainBody, { color: colors.navy }]}>{explanation}</Text>
        </SurfaceCard>
      ) : null}

      {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}

      <View style={styles.actions}>
        <PrimaryButton
          label={busy ? 'Saving…' : 'Save answer'}
          onPress={onSave}
          disabled={busy || answer.selectedIndex == null}
        />
        <View style={styles.navRow}>
          <PrimaryButton
            label="Previous"
            variant="ghost"
            style={styles.flexBtn}
            disabled={index === 0 || busy}
            onPress={() => setIndex((i) => Math.max(0, i - 1))}
          />
          <PrimaryButton
            label={index >= exam.items.length - 1 ? 'Review' : 'Next'}
            style={styles.flexBtn}
            disabled={busy}
            onPress={() => {
              if (index >= exam.items.length - 1) {
                router.push(`/exam/${exam.id}/review`);
              } else {
                setIndex((i) => i + 1);
              }
            }}
          />
        </View>
        <PrimaryButton
          label={item.flagged ? 'Unflag' : 'Flag for review'}
          variant="secondary"
          onPress={onToggleFlag}
          disabled={busy}
        />
        <PrimaryButton
          label="Review before submit"
          variant="ghost"
          onPress={() => router.push(`/exam/${exam.id}/review`)}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  answeredMeta: { ...typography.caption, fontWeight: '600' },
  explainTitle: { fontWeight: '700' },
  explainBody: { ...typography.body },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  navRow: { flexDirection: 'row', gap: spacing.sm },
  flexBtn: { flex: 1 },
});
