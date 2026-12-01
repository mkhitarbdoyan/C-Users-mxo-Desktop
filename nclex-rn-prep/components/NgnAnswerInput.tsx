import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { radii, shadow, spacing, typography } from '@/constants/theme';
import type { ItemType } from '@/types';

export type NgnResponseValue =
  | { type: 'multiple_choice'; index: number }
  | { type: 'sata'; indices: number[] }
  | { type: 'ordered'; order: number[] }
  | { type: 'bow_tie'; actions: number[]; condition: number; parameters: number[] }
  | { type: 'matrix'; cells: Record<string, number> }
  | { type: 'cloze'; indices: number[] };

type Props = {
  itemType: ItemType;
  choices: unknown;
  value: NgnResponseValue | null;
  disabled?: boolean;
  onChange: (next: NgnResponseValue) => void;
};

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

export function NgnAnswerInput({ itemType, choices, value, disabled, onChange }: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme];

  if (itemType === 'multiple_choice') {
    const options = asStringArray(choices);
    const selected = value?.type === 'multiple_choice' ? value.index : null;
    return (
      <View style={styles.stack}>
        {options.map((choice, i) => {
          const isSelected = selected === i;
          return (
            <ChoiceRow
              key={`mc-${i}`}
              letter={String.fromCharCode(65 + i)}
              label={choice}
              selected={isSelected}
              disabled={disabled}
              colors={colors}
              onPress={() => onChange({ type: 'multiple_choice', index: i })}
            />
          );
        })}
      </View>
    );
  }

  if (itemType === 'sata') {
    const options = asStringArray(choices);
    const selected = new Set(value?.type === 'sata' ? value.indices : []);
    return (
      <View style={styles.stack}>
        <Text style={[styles.hint, { color: colors.textMuted }]}>Select all that apply</Text>
        {options.map((choice, i) => {
          const isSelected = selected.has(i);
          return (
            <ChoiceRow
              key={`sata-${i}`}
              letter={isSelected ? '✓' : String.fromCharCode(65 + i)}
              label={choice}
              selected={isSelected}
              disabled={disabled}
              colors={colors}
              onPress={() => {
                const next = new Set(selected);
                if (next.has(i)) next.delete(i);
                else next.add(i);
                onChange({ type: 'sata', indices: [...next].sort((a, b) => a - b) });
              }}
            />
          );
        })}
      </View>
    );
  }

  if (itemType === 'ordered_response') {
    const options = asStringArray(choices);
    const order = value?.type === 'ordered' ? value.order : [];
    return (
      <View style={styles.stack}>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Tap options in the correct order (tap again to clear)
        </Text>
        {options.map((choice, i) => {
          const position = order.indexOf(i);
          const isSelected = position >= 0;
          return (
            <ChoiceRow
              key={`ord-${i}`}
              letter={isSelected ? String(position + 1) : '•'}
              label={choice}
              selected={isSelected}
              disabled={disabled}
              colors={colors}
              onPress={() => {
                if (order.includes(i)) {
                  onChange({ type: 'ordered', order: order.filter((x) => x !== i) });
                } else {
                  onChange({ type: 'ordered', order: [...order, i] });
                }
              }}
            />
          );
        })}
      </View>
    );
  }

  if (itemType === 'bow_tie' && choices && typeof choices === 'object') {
    const obj = choices as {
      actions?: string[];
      condition?: string[];
      parameters?: string[];
    };
    const actions = asStringArray(obj.actions);
    const conditions = asStringArray(obj.condition);
    const parameters = asStringArray(obj.parameters);
    const current =
      value?.type === 'bow_tie'
        ? value
        : { type: 'bow_tie' as const, actions: [] as number[], condition: -1, parameters: [] as number[] };

    const toggleMulti = (key: 'actions' | 'parameters', index: number) => {
      const set = new Set(current[key]);
      if (set.has(index)) set.delete(index);
      else set.add(index);
      onChange({
        ...current,
        [key]: [...set].sort((a, b) => a - b),
      });
    };

    return (
      <View style={styles.stack}>
        <Text style={[styles.section, { color: colors.navy }]}>Actions to take</Text>
        {actions.map((label, i) => (
          <ChoiceRow
            key={`act-${i}`}
            letter={current.actions.includes(i) ? '✓' : String.fromCharCode(65 + i)}
            label={label}
            selected={current.actions.includes(i)}
            disabled={disabled}
            colors={colors}
            onPress={() => toggleMulti('actions', i)}
          />
        ))}
        <Text style={[styles.section, { color: colors.navy }]}>Potential condition</Text>
        {conditions.map((label, i) => (
          <ChoiceRow
            key={`cond-${i}`}
            letter={String.fromCharCode(65 + i)}
            label={label}
            selected={current.condition === i}
            disabled={disabled}
            colors={colors}
            onPress={() => onChange({ ...current, condition: i })}
          />
        ))}
        <Text style={[styles.section, { color: colors.navy }]}>Parameters to monitor</Text>
        {parameters.map((label, i) => (
          <ChoiceRow
            key={`param-${i}`}
            letter={current.parameters.includes(i) ? '✓' : String.fromCharCode(65 + i)}
            label={label}
            selected={current.parameters.includes(i)}
            disabled={disabled}
            colors={colors}
            onPress={() => toggleMulti('parameters', i)}
          />
        ))}
      </View>
    );
  }

  if (itemType === 'matrix' && choices && typeof choices === 'object') {
    const obj = choices as { rows?: string[]; columns?: string[] };
    const rows = asStringArray(obj.rows);
    const columns = asStringArray(obj.columns);
    const cells = value?.type === 'matrix' ? { ...value.cells } : {};
    return (
      <View style={styles.stack}>
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          Choose one column for each row
        </Text>
        {rows.map((row, rowIndex) => (
          <View key={`row-${rowIndex}`} style={styles.matrixBlock}>
            <Text style={[styles.matrixRow, { color: colors.navy }]}>{row}</Text>
            <View style={styles.matrixCols}>
              {columns.map((col, colIndex) => {
                const selected = Number(cells[String(rowIndex)]) === colIndex;
                return (
                  <Pressable
                    key={`cell-${rowIndex}-${colIndex}`}
                    disabled={disabled}
                    onPress={() =>
                      onChange({
                        type: 'matrix',
                        cells: { ...cells, [String(rowIndex)]: colIndex },
                      })
                    }
                    style={[
                      styles.matrixChip,
                      {
                        borderColor: selected ? colors.tint : colors.border,
                        backgroundColor: selected ? colors.accentSoft : colors.surface,
                      },
                    ]}
                  >
                    <Text style={{ color: colors.navy, fontWeight: selected ? '700' : '500', fontSize: 12 }}>
                      {col}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (itemType === 'cloze' && choices && typeof choices === 'object') {
    const blanks = Array.isArray((choices as { blanks?: unknown }).blanks)
      ? ((choices as { blanks: { options?: string[] }[] }).blanks)
      : [];
    const indices = value?.type === 'cloze' ? [...value.indices] : blanks.map(() => -1);
    return (
      <View style={styles.stack}>
        <Text style={[styles.hint, { color: colors.textMuted }]}>Complete each blank</Text>
        {blanks.map((blank, blankIndex) => (
          <View key={`blank-${blankIndex}`} style={styles.matrixBlock}>
            <Text style={[styles.section, { color: colors.navy }]}>Blank {blankIndex + 1}</Text>
            {asStringArray(blank.options).map((opt, optIndex) => (
              <ChoiceRow
                key={`blank-${blankIndex}-${optIndex}`}
                letter={String.fromCharCode(65 + optIndex)}
                label={opt}
                selected={indices[blankIndex] === optIndex}
                disabled={disabled}
                colors={colors}
                onPress={() => {
                  const next = [...indices];
                  next[blankIndex] = optIndex;
                  onChange({ type: 'cloze', indices: next });
                }}
              />
            ))}
          </View>
        ))}
      </View>
    );
  }

  return (
    <Text style={{ color: colors.error }}>Unsupported item type: {itemType}</Text>
  );
}

function ChoiceRow({
  letter,
  label,
  selected,
  disabled,
  colors,
  onPress,
}: {
  letter: string;
  label: string;
  selected: boolean;
  disabled?: boolean;
  colors: (typeof Colors)['light'];
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.choice,
        shadow.soft,
        {
          borderColor: selected ? colors.tint : colors.border,
          backgroundColor: selected ? colors.accentSoft : colors.surface,
        },
      ]}
    >
      <View
        style={[
          styles.choiceLetterWrap,
          { backgroundColor: selected ? colors.tint : colors.accentSoft },
        ]}
      >
        <Text style={[styles.choiceLetter, { color: selected ? '#FFFFFF' : colors.tint }]}>
          {letter}
        </Text>
      </View>
      <Text style={[styles.choiceText, { color: colors.navy }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  hint: { ...typography.caption, marginBottom: spacing.xs },
  section: { ...typography.caption, fontWeight: '700', marginTop: spacing.sm },
  choice: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  choiceLetterWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLetter: { fontWeight: '700', fontSize: 14 },
  choiceText: { flex: 1, ...typography.body },
  matrixBlock: { gap: spacing.sm, marginBottom: spacing.sm },
  matrixRow: { ...typography.body, fontWeight: '600' },
  matrixCols: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  matrixChip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
