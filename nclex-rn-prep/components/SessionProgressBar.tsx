import { StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { radii, spacing, typography } from '@/constants/theme';

type Props = {
  /** 0–1 fill ratio. */
  progress: number;
  label?: string;
  /** Optional secondary caption on the right. */
  trailing?: string;
  tone?: 'tint' | 'warning' | 'success';
};

export function SessionProgressBar({
  progress,
  label,
  trailing,
  tone = 'tint',
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const fill =
    tone === 'warning' ? colors.warning : tone === 'success' ? colors.success : colors.tint;
  const pct = Math.max(0, Math.min(1, progress));

  return (
    <View style={styles.wrap}>
      {(label || trailing) && (
        <View style={styles.row}>
          {label ? (
            <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
          ) : (
            <View />
          )}
          {trailing ? (
            <Text style={[styles.trailing, { color: colors.navy }]}>{trailing}</Text>
          ) : null}
        </View>
      )}
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <View style={[styles.fill, { width: `${Math.round(pct * 100)}%`, backgroundColor: fill }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { ...typography.caption, fontWeight: '600' },
  trailing: { ...typography.caption, fontWeight: '700', fontVariant: ['tabular-nums'] },
  track: { height: 8, borderRadius: radii.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.pill },
});
