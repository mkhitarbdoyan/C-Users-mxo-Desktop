import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { radii, spacing } from '@/constants/theme';

export type ExamNavItem = {
  orderIndex: number;
  answered: boolean;
  flagged: boolean;
};

type Props = {
  items: ExamNavItem[];
  currentIndex: number;
  onJump: (index: number) => void;
};

/** Compact jump strip for fixed exams — answered / flagged / current at a glance. */
export function ExamNavStrip({ items, currentIndex, onJump }: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {items.map((item, i) => {
        const current = i === currentIndex;
        let bg = colors.surface;
        let border = colors.border;
        let fg = colors.textMuted;
        if (current) {
          bg = colors.tint;
          border = colors.tint;
          fg = '#FFFFFF';
        } else if (item.flagged) {
          bg = colors.accentSoft;
          border = colors.warning;
          fg = colors.navy;
        } else if (item.answered) {
          bg = colors.successBg;
          border = colors.success;
          fg = colors.navy;
        }
        return (
          <Pressable
            key={`nav-${item.orderIndex}`}
            onPress={() => onJump(i)}
            style={[styles.chip, { backgroundColor: bg, borderColor: border }]}
            accessibilityRole="button"
            accessibilityState={{ selected: current }}
            accessibilityLabel={`Question ${i + 1}${item.answered ? ', answered' : ''}${item.flagged ? ', flagged' : ''}`}
          >
            <Text style={[styles.chipText, { color: fg }]}>{i + 1}</Text>
            {item.flagged && !current ? (
              <View style={[styles.dot, { backgroundColor: colors.warning }]} />
            ) : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  chip: {
    minWidth: 40,
    height: 40,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  chipText: { fontWeight: '700', fontSize: 13 },
  dot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});
