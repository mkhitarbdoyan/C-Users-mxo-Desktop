import { Pressable, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/PrimaryButton';
import { SurfaceCard } from '@/components/SurfaceCard';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { radii, spacing, typography } from '@/constants/theme';
import type { WeaknessBucket, WeaknessReport } from '@/lib/weaknessAnalysis';

type Props = {
  report: WeaknessReport;
  onPracticeGaps: () => void;
  onDone: () => void;
  doneLabel?: string;
};

export function WeaknessSummary({
  report,
  onPracticeGaps,
  onDone,
  doneLabel = 'Done',
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme];

  return (
    <View style={styles.root}>
      <Text style={[styles.title, { color: colors.navy }]}>Session weakness analysis</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {report.sessionLabel} · {report.correct}/{report.total} correct (
        {report.accuracyPercent}%)
      </Text>
      <Text style={[styles.headline, { color: colors.navy }]}>{report.headline}</Text>

      <BucketSection
        title="Client needs"
        caption="NCSBN-style area performance for this session"
        buckets={report.byClientNeed}
        colors={colors}
      />
      <BucketSection
        title="Question formats"
        caption="Where item type tripped you up"
        buckets={report.byFormat}
        colors={colors}
      />
      <BucketSection
        title="Content topics"
        caption="Clinical topics with the most misses"
        buckets={report.byTopic}
        colors={colors}
      />

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.navy }]}>Suggested next set</Text>
        <Text style={[styles.sectionCaption, { color: colors.textSecondary }]}>
          {report.suggested.length
            ? 'Practice items targeting your weakest topics and formats.'
            : 'Not enough gap signal yet — keep practicing a mixed set.'}
        </Text>
        {report.suggested.map((q, i) => (
          <SurfaceCard key={q.id} style={styles.suggestCard}>
            <Text style={[styles.suggestIndex, { color: colors.tint }]}>
              {i + 1}. {q.reason}
            </Text>
            <Text style={[styles.suggestStem, { color: colors.navy }]} numberOfLines={3}>
              {q.stem}
            </Text>
          </SurfaceCard>
        ))}
      </View>

      <View style={styles.actions}>
        <PrimaryButton
          label={
            report.suggested.length
              ? `Practice ${report.suggested.length} gap questions`
              : 'Continue practice'
          }
          onPress={onPracticeGaps}
        />
        <PrimaryButton label={doneLabel} variant="ghost" onPress={onDone} />
      </View>
    </View>
  );
}

function BucketSection({
  title,
  caption,
  buckets,
  colors,
}: {
  title: string;
  caption: string;
  buckets: WeaknessBucket[];
  colors: (typeof Colors)['light'];
}) {
  const visible = buckets.filter((b) => b.attempted > 0);
  if (visible.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.navy }]}>{title}</Text>
      <Text style={[styles.sectionCaption, { color: colors.textSecondary }]}>{caption}</Text>
      {visible.map((b) => (
        <BucketRow key={b.key} bucket={b} colors={colors} />
      ))}
    </View>
  );
}

function BucketRow({
  bucket,
  colors,
}: {
  bucket: WeaknessBucket;
  colors: (typeof Colors)['light'];
}) {
  const pct = bucket.accuracyPercent;
  const fill =
    pct >= 80 ? colors.success : bucket.highlighted ? colors.error : colors.warning;
  return (
    <Pressable
      style={[
        styles.bucket,
        {
          borderColor: bucket.highlighted ? colors.error : colors.border,
          backgroundColor: bucket.highlighted ? colors.errorBg : colors.surface,
        },
      ]}
    >
      <View style={styles.bucketTop}>
        <Text style={[styles.bucketLabel, { color: colors.navy }]}>
          {bucket.label}
          {bucket.highlighted ? ' · weakest' : ''}
        </Text>
        <Text style={[styles.bucketStat, { color: colors.navy }]}>
          {bucket.correct}/{bucket.attempted} · {pct}%
        </Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View style={[styles.fill, { width: `${pct}%`, backgroundColor: fill }]} />
      </View>
      {bucket.missed > 0 ? (
        <Text style={[styles.missed, { color: colors.textMuted }]}>
          {bucket.missed} missed
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  title: { ...typography.title },
  subtitle: { ...typography.caption, marginTop: -spacing.xs },
  headline: { ...typography.body, fontWeight: '600', lineHeight: 24 },
  section: { gap: spacing.sm, marginTop: spacing.sm },
  sectionTitle: { ...typography.heading },
  sectionCaption: { ...typography.caption, marginBottom: spacing.xs },
  bucket: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  bucketTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    alignItems: 'flex-start',
  },
  bucketLabel: { flex: 1, fontWeight: '700', fontSize: 14, lineHeight: 20 },
  bucketStat: { ...typography.caption, fontWeight: '700', fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: radii.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.pill },
  missed: { ...typography.caption },
  suggestCard: { gap: spacing.xs },
  suggestIndex: { fontWeight: '700', fontSize: 12 },
  suggestStem: { ...typography.body, fontSize: 15, lineHeight: 22 },
  actions: { gap: spacing.sm, marginTop: spacing.md },
});
