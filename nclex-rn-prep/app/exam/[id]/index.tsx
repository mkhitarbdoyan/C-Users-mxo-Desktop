import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { NgnAnswerInput, type NgnResponseValue } from '@/components/NgnAnswerInput';
import { PrimaryButton } from '@/components/PrimaryButton';
import { QuestionImage } from '@/components/QuestionImage';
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
import type { ItemType } from '@/types';

function formatRemaining(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function responseFromItem(item: ExamSessionView['items'][number]): NgnResponseValue | null {
  const itemType = (item.question.itemType ?? 'multiple_choice') as ItemType;
  if (itemType === 'multiple_choice' && typeof item.selectedIndex === 'number') {
    return { type: 'multiple_choice', index: item.selectedIndex };
  }
  if (item.responseJson && typeof item.responseJson === 'object') {
    return item.responseJson as NgnResponseValue;
  }
  return null;
}

function canSubmit(itemType: ItemType, value: NgnResponseValue | null): boolean {
  if (!value) return false;
  switch (itemType) {
    case 'multiple_choice':
      return value.type === 'multiple_choice';
    case 'sata':
      return value.type === 'sata' && value.indices.length > 0;
    case 'ordered_response':
      return value.type === 'ordered' && value.order.length > 0;
    case 'bow_tie':
      return (
        value.type === 'bow_tie' &&
        value.condition >= 0 &&
        (value.actions.length > 0 || value.parameters.length > 0)
      );
    case 'matrix':
      return value.type === 'matrix' && Object.keys(value.cells).length > 0;
    case 'cloze':
      return value.type === 'cloze' && value.indices.length > 0 && value.indices.every((n) => n >= 0);
    default:
      return false;
  }
}

export default function ExamSessionScreen() {
  const { id, q } = useLocalSearchParams<{ id: string; q?: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme];

  const [exam, setExam] = useState<ExamSessionView | null>(null);
  const [index, setIndex] = useState(0);
  const [response, setResponse] = useState<NgnResponseValue | null>(null);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [explanationImageUrl, setExplanationImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(0);

  const isCat = exam?.mode === 'cat';

  const load = useCallback(async () => {
    if (!id) return;
    const data = await getExam(id);
    setExam(data);
    setRemaining(data.remainingSec);
    return data;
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
    if (q == null || q === '' || isCat) return;
    const next = Number(Array.isArray(q) ? q[0] : q);
    if (!Number.isFinite(next) || next < 0) return;
    setIndex(next);
  }, [q, isCat]);

  useEffect(() => {
    if (!exam?.items.length) return;
    if (isCat) {
      setIndex(exam.items.length - 1);
      return;
    }
    setIndex((current) => Math.min(current, exam.items.length - 1));
  }, [exam?.items.length, isCat]);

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
  const itemType = (item?.question.itemType ?? 'multiple_choice') as ItemType;

  useEffect(() => {
    if (!item) return;
    setResponse(responseFromItem(item));
    setExplanation(item.aiExplanation);
    setExplanationImageUrl(item.question.imageUrl ?? null);
  }, [item?.questionId]);

  const progressLabel = useMemo(() => {
    if (!exam) return '';
    if (isCat) {
      const max = exam.catMaxItems ?? exam.items.length;
      return `CAT item ${index + 1} (up to ${max})`;
    }
    return `Question ${index + 1} of ${exam.items.length}`;
  }, [exam, index, isCat]);

  const onSubmitResponse = async () => {
    if (!exam || !item || busy || !response || !canSubmit(itemType, response)) return;
    setBusy(true);
    setError(null);
    try {
      const body =
        itemType === 'multiple_choice' && response.type === 'multiple_choice'
          ? {
              questionId: item.questionId,
              selectedIndex: response.index,
              flagged: item.flagged,
            }
          : {
              questionId: item.questionId,
              response,
              flagged: item.flagged,
            };

      const result = await submitExamAnswer(exam.id, body);
      if (result.exam) {
        setExam(result.exam);
        setRemaining(result.exam.remainingSec);
        if (result.exam.mode === 'cat') {
          setIndex(result.exam.items.length - 1);
        }
      } else {
        await load();
      }

      try {
        const explained = await explainExamAnswer(exam.id, item.questionId);
        setExplanation(explained.explanation);
        setExplanationImageUrl(explained.imageUrl ?? item.question.imageUrl ?? null);
      } catch {
        // Explanations are optional; don't block answering.
      }

      if (result.catComplete) {
        router.replace(`/exam/${exam.id}/results`);
      }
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

  const answered = Boolean(item.answeredAt);

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <View style={styles.topRow}>
        <Text style={[styles.progress, { color: colors.textMuted }]}>{progressLabel}</Text>
        <Text style={[styles.timer, { color: remaining < 60 ? colors.error : colors.navy }]}>
          {formatRemaining(remaining)}
        </Text>
      </View>
      <View style={styles.metaRow}>
        <SystemChip system={item.question.system} />
        <Text style={[styles.badge, { color: colors.tint }]}>
          {isCat ? 'CAT' : 'Standard'} · {itemType.replace('_', ' ')}
        </Text>
      </View>

      <SurfaceCard>
        <Text style={[styles.stem, { color: colors.navy }]}>{item.question.stem}</Text>
      </SurfaceCard>

      <QuestionImage uri={item.question.imageUrl} caption="Clinical image for this item" />

      <NgnAnswerInput
        itemType={itemType}
        choices={item.question.choices}
        value={response}
        disabled={busy || (isCat && answered)}
        onChange={setResponse}
      />

      {!answered || !isCat ? (
        <PrimaryButton
          label={busy ? 'Saving…' : answered ? 'Update answer' : 'Submit answer'}
          disabled={busy || !canSubmit(itemType, response)}
          onPress={onSubmitResponse}
        />
      ) : null}

      {explanation ? (
        <SurfaceCard style={{ backgroundColor: colors.backgroundWash, gap: spacing.md }}>
          <Text style={[styles.explainTitle, { color: colors.tint }]}>AI explanation</Text>
          <QuestionImage uri={explanationImageUrl} caption="Image referenced in explanation" />
          <Text style={[styles.explainBody, { color: colors.navy }]}>{explanation}</Text>
        </SurfaceCard>
      ) : null}

      {error ? <Text style={{ color: colors.error }}>{error}</Text> : null}

      <View style={styles.actions}>
        {!isCat ? (
          <PrimaryButton
            label={item.flagged ? 'Unflag question' : 'Flag for review'}
            variant="secondary"
            onPress={onToggleFlag}
            disabled={busy}
          />
        ) : null}
        {!isCat ? (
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
        ) : (
          <PrimaryButton
            label="End CAT & view results"
            variant="ghost"
            onPress={() => router.push(`/exam/${exam.id}/results`)}
          />
        )}
        {!isCat ? (
          <PrimaryButton
            label="Review before submit"
            variant="ghost"
            onPress={() => router.push(`/exam/${exam.id}/review`)}
          />
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { padding: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  progress: { ...typography.caption, fontWeight: '600' },
  badge: { ...typography.caption, fontWeight: '700', textTransform: 'uppercase' },
  timer: { fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  stem: { ...typography.body, fontSize: 17, lineHeight: 26, fontWeight: '600' },
  explainTitle: { fontWeight: '700', marginBottom: spacing.sm },
  explainBody: { ...typography.body },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  navRow: { flexDirection: 'row', gap: spacing.sm },
  flexBtn: { flex: 1 },
});
