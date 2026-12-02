import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { SurfaceCard } from '@/components/SurfaceCard';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { spacing, typography } from '@/constants/theme';
import { answerCat, endCat, getCat, type CatSessionView } from '@/lib/api/cat';

export default function CatSessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const [session, setSession] = useState<CatSessionView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const s = await getCat(id);
    setSession(s);
    setSelected(null);
  }, [id]);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : 'Failed to load CAT'));
  }, [load]);

  const onAnswer = async () => {
    if (!session?.currentQuestion || selected == null || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await answerCat(session.id, {
        questionId: session.currentQuestion.id,
        selectedIndex: selected,
      });
      setSession(next);
      setSelected(null);
      if (next.lastAnswer) {
        setFlash(
          `${next.lastAnswer.correct ? 'Correct' : 'Incorrect'} · θ=${next.lastAnswer.theta.toFixed(2)} · SEM=${next.lastAnswer.sem.toFixed(2)}`
        );
      }
      if (next.status !== 'in_progress') {
        setFlash(
          (prev) =>
            `${prev ?? ''} → Prediction: ${next.prediction.toUpperCase()} (${next.stopReason})`
        );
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

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
    >
      <Text style={[styles.title, { color: colors.navy }]}>CAT practice</Text>
      <Text style={[styles.meta, { color: colors.textSecondary }]}>
        Items {session.itemsAdministered}/{session.maxItems} · θ {session.theta.toFixed(2)} · SEM{' '}
        {session.sem.toFixed(2)} · {session.correctCount} correct
      </Text>
      {flash ? <Text style={[styles.flash, { color: colors.tint }]}>{flash}</Text> : null}

      {done ? (
        <SurfaceCard style={{ gap: spacing.sm }}>
          <Text style={[styles.heading, { color: colors.navy }]}>Session complete</Text>
          <Text style={{ color: colors.textSecondary }}>
            Prediction: {session.prediction} · Stop: {session.stopReason ?? 'ended'}
          </Text>
          <PrimaryButton label="Back to exam lobby" onPress={() => router.replace('/(tabs)/exam')} />
        </SurfaceCard>
      ) : q ? (
        <SurfaceCard style={{ gap: spacing.md }}>
          <Text style={[styles.heading, { color: colors.navy }]}>
            {q.format ?? 'standard'} · {q.difficulty ?? 'medium'}
          </Text>
          <Text style={{ color: colors.text, ...typography.body }}>{q.stem}</Text>
          {(q.choices ?? []).map((choice, idx) => {
            const on = selected === idx;
            return (
              <Pressable
                key={`${q.id}-${idx}`}
                onPress={() => setSelected(idx)}
                style={[
                  styles.choice,
                  {
                    borderColor: on ? colors.tint : colors.border,
                    backgroundColor: on ? colors.tint + '22' : colors.surface,
                  },
                ]}
              >
                <Text style={{ color: colors.text }}>{choice}</Text>
              </Pressable>
            );
          })}
          <PrimaryButton
            label={busy ? 'Scoring…' : 'Submit & next'}
            disabled={busy || selected == null}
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

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { padding: spacing.xl, gap: spacing.md, paddingBottom: spacing.xxl },
  title: { ...typography.title },
  heading: { ...typography.heading },
  meta: { ...typography.caption },
  flash: { ...typography.caption, fontWeight: '700' },
  choice: {
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
  },
});
