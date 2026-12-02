import { Link } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconBadge } from '@/components/IconBadge';
import { PrimaryButton } from '@/components/PrimaryButton';
import { SurfaceCard } from '@/components/SurfaceCard';
import { useColorScheme } from '@/components/useColorScheme';
import { useAuth } from '@/context/AuthContext';
import { useProfile } from '@/context/ProfileContext';
import { useProgress } from '@/context/ProgressContext';
import Colors from '@/constants/Colors';
import { radii, spacing, typography } from '@/constants/theme';
import { FLASHCARDS } from '@/data/flashcards';
import { QUESTIONS } from '@/data/questions';
import { listCatSessionHistory } from '@/lib/api/cat';
import type { CatSessionHistoryRecord, QuestionFormat } from '@/types';

const FORMAT_ORDER: QuestionFormat[] = [
  'standard',
  'sata',
  'ordered',
  'bowtie',
  'trend',
  'matrix',
  'cloze',
];

const FORMAT_SHORT: Record<QuestionFormat, string> = {
  standard: 'MCQ',
  sata: 'SATA',
  ordered: 'Ordered',
  bowtie: 'Bow-tie',
  trend: 'Trend',
  matrix: 'Matrix',
  cloze: 'Cloze',
};

function formatRelative(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export default function HomeScreen() {
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const { session } = useAuth();
  const { profile } = useProfile();
  const { stats, ready } = useProgress();
  const [catHistory, setCatHistory] = useState<CatSessionHistoryRecord[]>([]);

  useEffect(() => {
    if (!session) {
      setCatHistory([]);
      return;
    }
    let cancelled = false;
    listCatSessionHistory(5)
      .then((res) => {
        if (!cancelled) setCatHistory(res.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setCatHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [session?.token]);

  const greetingName = profile?.name || session?.user.name;
  const accuracy =
    !ready || stats.accuracyPercent === null ? '—' : `${stats.accuracyPercent}%`;

  const formatCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of QUESTIONS) {
      const f = q.format ?? 'standard';
      counts[f] = (counts[f] ?? 0) + 1;
    }
    return FORMAT_ORDER.map((f) => ({ format: f, count: counts[f] ?? 0 })).filter(
      (r) => r.count > 0
    );
  }, []);

  const recentPractice = ready ? stats.recentSessions.slice(0, 3) : [];

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <View style={[styles.heroWash, { backgroundColor: colors.backgroundWash }]}>
        <View style={[styles.swoosh, { backgroundColor: colors.tint, opacity: 0.14 }]} />
        <View style={[styles.swooshAlt, { backgroundColor: colors.tintAlt, opacity: 0.12 }]} />

        <Text style={[styles.brand, { color: colors.tint }]}>NCLEX RN Prep</Text>
        <Text style={[styles.headline, { color: colors.navy }]}>
          {greetingName
            ? `Hi ${greetingName.split(' ')[0]} — ready to practice?`
            : 'Build clinical judgment with calm, focused practice.'}
        </Text>
        <Text style={[styles.support, { color: colors.textSecondary }]}>
          Questions, flashcards, and progress in one light clinical study space.
        </Text>
      </View>

      <View style={styles.actions}>
        <Link href="/practice" asChild>
          <PrimaryButton label="Start practice" />
        </Link>
        <View style={styles.secondaryActions}>
          <Link href="/exam" asChild>
            <PrimaryButton label="Exam / CAT" variant="secondary" style={styles.flexBtn} />
          </Link>
          <Link href="/flashcards" asChild>
            <PrimaryButton label="Flashcards" variant="secondary" style={styles.flexBtn} />
          </Link>
        </View>
      </View>

      <View style={styles.metaRow}>
        <MetricCard
          label="Bank"
          value={QUESTIONS.length.toLocaleString()}
          tone="teal"
          colors={colors}
          glyph="Q"
        />
        <MetricCard
          label="Flashcards"
          value={String(FLASHCARDS.length)}
          tone="cyan"
          colors={colors}
          glyph="F"
        />
        <MetricCard label="Accuracy" value={accuracy} tone="purple" colors={colors} glyph="%" />
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.navy }]}>Question bank</Text>
        <Text style={[styles.sectionSupport, { color: colors.textSecondary }]}>
          Format mix across the offline bank used for practice.
        </Text>
        <View style={styles.formatGrid}>
          {formatCounts.map((row) => (
            <View
              key={row.format}
              style={[styles.formatCell, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text style={[styles.formatCount, { color: colors.navy }]}>
                {row.count.toLocaleString()}
              </Text>
              <Text style={[styles.formatLabel, { color: colors.textMuted }]}>
                {FORMAT_SHORT[row.format]}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.navy }]}>Recent sessions</Text>
        <Text style={[styles.sectionSupport, { color: colors.textSecondary }]}>
          Latest practice closes and CAT history when signed in.
        </Text>

        {recentPractice.length === 0 && catHistory.length === 0 ? (
          <SurfaceCard>
            <Text style={{ color: colors.textSecondary, ...typography.body }}>
              No recent sessions yet. Finish a practice set or CAT run to see results here.
            </Text>
          </SurfaceCard>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {catHistory.map((h) => (
              <SurfaceCard key={h.id} style={styles.sessionRow}>
                <View style={styles.sessionTop}>
                  <Text style={[styles.sessionTitle, { color: colors.navy }]}>
                    CAT · {h.prediction.toUpperCase()}
                  </Text>
                  <Text style={[styles.sessionWhen, { color: colors.textMuted }]}>
                    {formatRelative(h.endedAt)}
                  </Text>
                </View>
                <Text style={[styles.sessionMeta, { color: colors.textSecondary }]}>
                  {h.itemsAdministered} items · {h.correctCount} correct · θ{' '}
                  {h.finalTheta.toFixed(2)} · SEM {h.finalSem.toFixed(2)}
                </Text>
              </SurfaceCard>
            ))}
            {recentPractice.map((s) => (
              <SurfaceCard key={s.id} style={styles.sessionRow}>
                <View style={styles.sessionTop}>
                  <Text style={[styles.sessionTitle, { color: colors.navy }]}>Practice</Text>
                  <Text style={[styles.sessionWhen, { color: colors.textMuted }]}>
                    {formatRelative(s.endedAt)}
                  </Text>
                </View>
                <Text style={[styles.sessionMeta, { color: colors.textSecondary }]}>
                  {s.attemptCount} answered · {s.correctCount} correct
                  {s.attemptCount
                    ? ` · ${Math.round((s.correctCount / s.attemptCount) * 100)}%`
                    : ''}
                </Text>
              </SurfaceCard>
            ))}
          </View>
        )}
      </View>

      <View style={[styles.section, styles.bottomLinks]}>
        <Link href="/learn" asChild>
          <PrimaryButton label="Browse topics" variant="ghost" />
        </Link>
        <Link href="/progress" asChild>
          <PrimaryButton label="Full progress" variant="ghost" />
        </Link>
      </View>
    </ScrollView>
  );
}

function MetricCard({
  label,
  value,
  tone,
  colors,
  glyph,
}: {
  label: string;
  value: string;
  tone: 'teal' | 'cyan' | 'purple';
  colors: (typeof Colors)['light'];
  glyph: string;
}) {
  const glyphColor =
    tone === 'purple' ? colors.purple : tone === 'cyan' ? colors.tintAlt : colors.tint;

  return (
    <SurfaceCard style={styles.metaItem} padded={false}>
      <View style={styles.metaInner}>
        <IconBadge tone={tone} size={36}>
          <Text style={[styles.glyph, { color: glyphColor }]}>{glyph}</Text>
        </IconBadge>
        <Text style={[styles.metaValue, { color: colors.navy }]}>{value}</Text>
        <Text style={[styles.metaLabel, { color: colors.textMuted }]}>{label}</Text>
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  heroWash: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
    overflow: 'hidden',
    borderBottomLeftRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
  },
  swoosh: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -60,
    right: -40,
    transform: [{ scaleX: 1.4 }],
  },
  swooshAlt: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    bottom: -40,
    left: -30,
  },
  brand: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  headline: {
    ...typography.display,
    maxWidth: 340,
  },
  support: {
    ...typography.body,
    maxWidth: 320,
  },
  actions: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: { flex: 1 },
  metaRow: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
  },
  metaItem: {
    flex: 1,
  },
  metaInner: {
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: spacing.sm,
  },
  glyph: {
    fontWeight: '800',
    fontSize: 14,
  },
  metaValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  metaLabel: {
    ...typography.caption,
    textAlign: 'center',
  },
  section: {
    paddingHorizontal: spacing.xl,
    gap: spacing.sm,
  },
  sectionTitle: { ...typography.heading },
  sectionSupport: { ...typography.caption, marginBottom: spacing.xs },
  formatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  formatCell: {
    width: '23%',
    minWidth: 72,
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  formatCount: { fontSize: 16, fontWeight: '700' },
  formatLabel: { ...typography.caption, fontSize: 11 },
  sessionRow: { gap: spacing.xs },
  sessionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  sessionTitle: { fontWeight: '700', fontSize: 15 },
  sessionWhen: { ...typography.caption },
  sessionMeta: { ...typography.caption },
  bottomLinks: { gap: spacing.sm },
});
