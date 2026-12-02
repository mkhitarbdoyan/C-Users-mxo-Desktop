import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { radii, shadow, spacing, typography } from '@/constants/theme';
import {
  emptyAnswer,
  formatHint,
  formatLabel,
  splitClozeTemplate,
  type QuestionAnswerValue,
} from '@/lib/questionAnswer';
import type { Question, QuestionFormat } from '@/types';

type Props = {
  question: Pick<
    Question,
    'id' | 'stem' | 'choices' | 'format' | 'matrixGrid' | 'clozeData' | 'correctIndex' | 'correctIndexes'
  >;
  value: QuestionAnswerValue;
  onChange: (next: QuestionAnswerValue) => void;
  disabled?: boolean;
  /** When set, highlight correct / incorrect after submit. */
  reveal?: boolean;
  showStem?: boolean;
};

export function QuestionPrompt({
  question,
  value,
  onChange,
  disabled = false,
  reveal = false,
  showStem = true,
}: Props) {
  const scheme = useColorScheme();
  const colors = Colors[scheme];
  const format = (question.format ?? 'standard') as QuestionFormat;

  return (
    <View style={styles.root}>
      <View style={styles.formatRow}>
        <Text style={[styles.formatBadge, { color: colors.tint, borderColor: colors.border }]}>
          {formatLabel(format)}
        </Text>
        <Text style={[styles.hint, { color: colors.textMuted }]}>{formatHint(format)}</Text>
      </View>

      {showStem ? (
        <Text style={[styles.stem, { color: colors.navy }]}>{question.stem}</Text>
      ) : null}

      {format === 'matrix' && question.matrixGrid ? (
        <MatrixPrompt
          grid={question.matrixGrid}
          value={value}
          onChange={onChange}
          disabled={disabled}
          reveal={reveal}
          colors={colors}
        />
      ) : null}

      {format === 'cloze' && question.clozeData ? (
        <ClozePrompt
          data={question.clozeData}
          value={value}
          onChange={onChange}
          disabled={disabled}
          reveal={reveal}
          colors={colors}
        />
      ) : null}

      {format === 'ordered' ? (
        <OrderedPrompt
          choices={question.choices}
          value={value}
          onChange={onChange}
          disabled={disabled}
          reveal={reveal}
          correctIndexes={question.correctIndexes}
          colors={colors}
        />
      ) : null}

      {(format === 'sata' || format === 'bowtie' || format === 'trend') && (
        <MultiChoicePrompt
          choices={question.choices}
          value={value}
          onChange={onChange}
          disabled={disabled}
          reveal={reveal}
          correctIndexes={
            question.correctIndexes?.length
              ? question.correctIndexes
              : [question.correctIndex]
          }
          colors={colors}
        />
      )}

      {(format === 'standard' || !question.format) && (
        <SingleChoicePrompt
          choices={question.choices}
          value={value}
          onChange={onChange}
          disabled={disabled}
          reveal={reveal}
          correctIndex={question.correctIndex}
          colors={colors}
        />
      )}
    </View>
  );
}

type ColorBag = (typeof Colors)['light'];

function SingleChoicePrompt({
  choices,
  value,
  onChange,
  disabled,
  reveal,
  correctIndex,
  colors,
}: {
  choices: string[];
  value: QuestionAnswerValue;
  onChange: (next: QuestionAnswerValue) => void;
  disabled: boolean;
  reveal: boolean;
  correctIndex: number;
  colors: ColorBag;
}) {
  return (
    <View style={styles.choices}>
      {choices.map((choice, i) => {
        const selected = value.selectedIndex === i;
        const isCorrect = reveal && i === correctIndex;
        const isWrong = reveal && selected && i !== correctIndex;
        return (
          <ChoiceRow
            key={`c-${i}`}
            letter={String.fromCharCode(65 + i)}
            label={choice}
            selected={selected}
            correct={isCorrect}
            wrong={isWrong}
            disabled={disabled}
            colors={colors}
            onPress={() =>
              onChange({
                ...emptyAnswer(),
                selectedIndex: i,
                selectedIndexes: [i],
              })
            }
          />
        );
      })}
    </View>
  );
}

function MultiChoicePrompt({
  choices,
  value,
  onChange,
  disabled,
  reveal,
  correctIndexes,
  colors,
}: {
  choices: string[];
  value: QuestionAnswerValue;
  onChange: (next: QuestionAnswerValue) => void;
  disabled: boolean;
  reveal: boolean;
  correctIndexes: number[];
  colors: ColorBag;
}) {
  const selected = new Set(value.selectedIndexes);
  const correct = new Set(correctIndexes);
  return (
    <View style={styles.choices}>
      {choices.map((choice, i) => {
        const on = selected.has(i);
        const isCorrect = reveal && correct.has(i);
        const isWrong = reveal && on && !correct.has(i);
        return (
          <ChoiceRow
            key={`m-${i}`}
            letter={String.fromCharCode(65 + i)}
            label={choice}
            selected={on}
            correct={isCorrect}
            wrong={isWrong}
            disabled={disabled}
            colors={colors}
            multi
            onPress={() => {
              const next = new Set(selected);
              if (next.has(i)) next.delete(i);
              else next.add(i);
              const indexes = [...next].sort((a, b) => a - b);
              onChange({
                ...value,
                selectedIndexes: indexes,
                selectedIndex: indexes[0] ?? null,
              });
            }}
          />
        );
      })}
    </View>
  );
}

function OrderedPrompt({
  choices,
  value,
  onChange,
  disabled,
  reveal,
  correctIndexes,
  colors,
}: {
  choices: string[];
  value: QuestionAnswerValue;
  onChange: (next: QuestionAnswerValue) => void;
  disabled: boolean;
  reveal: boolean;
  correctIndexes?: number[];
  colors: ColorBag;
}) {
  const order = value.selectedIndexes;
  const remaining = choices
    .map((label, i) => ({ label, i }))
    .filter((c) => !order.includes(c.i));

  return (
    <View style={styles.choices}>
      <View style={[styles.orderBox, { borderColor: colors.border, backgroundColor: colors.backgroundWash }]}>
        <Text style={[styles.orderTitle, { color: colors.navy }]}>Your sequence</Text>
        {order.length === 0 ? (
          <Text style={[styles.hint, { color: colors.textMuted }]}>Tap options below in order.</Text>
        ) : (
          order.map((idx, pos) => (
            <Text key={`ord-${idx}`} style={[styles.orderItem, { color: colors.navy }]}>
              {pos + 1}. {choices[idx]}
              {reveal && correctIndexes
                ? correctIndexes[pos] === idx
                  ? '  ✓'
                  : '  ✗'
                : ''}
            </Text>
          ))
        )}
        {!disabled && order.length > 0 ? (
          <Pressable
            onPress={() => onChange({ ...value, selectedIndexes: [], selectedIndex: null })}
            hitSlop={8}
          >
            <Text style={[styles.clearLink, { color: colors.tint }]}>Clear sequence</Text>
          </Pressable>
        ) : null}
      </View>
      {remaining.map(({ label, i }) => (
        <ChoiceRow
          key={`o-${i}`}
          letter={String.fromCharCode(65 + i)}
          label={label}
          selected={false}
          correct={false}
          wrong={false}
          disabled={disabled}
          colors={colors}
          onPress={() => {
            const selectedIndexes = [...order, i];
            onChange({
              ...value,
              selectedIndexes,
              selectedIndex: selectedIndexes[0] ?? null,
            });
          }}
        />
      ))}
    </View>
  );
}

function MatrixPrompt({
  grid,
  value,
  onChange,
  disabled,
  reveal,
  colors,
}: {
  grid: NonNullable<Question['matrixGrid']>;
  value: QuestionAnswerValue;
  onChange: (next: QuestionAnswerValue) => void;
  disabled: boolean;
  reveal: boolean;
  colors: ColorBag;
}) {
  const selected = new Set(value.selectedCells.map(([r, c]) => `${r}:${c}`));
  const correct = new Set(grid.correctCells.map(([r, c]) => `${r}:${c}`));

  const toggle = (r: number, c: number) => {
    const key = `${r}:${c}`;
    const next = new Set(selected);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    const selectedCells = [...next].map((k) => {
      const [rr, cc] = k.split(':').map(Number);
      return [rr, cc] as [number, number];
    });
    onChange({ ...value, selectedCells });
  };

  return (
    <View style={styles.matrixWrap}>
      <View style={styles.matrixHeaderRow}>
        <View style={styles.matrixCorner} />
        {grid.columns.map((col, c) => (
          <Text key={`col-${c}`} style={[styles.matrixColHead, { color: colors.textMuted }]} numberOfLines={3}>
            {col}
          </Text>
        ))}
      </View>
      {grid.rows.map((row, r) => (
        <View key={`row-${r}`} style={styles.matrixHeaderRow}>
          <Text style={[styles.matrixRowHead, { color: colors.navy }]} numberOfLines={4}>
            {row}
          </Text>
          {grid.columns.map((_, c) => {
            const key = `${r}:${c}`;
            const on = selected.has(key);
            const isCorrect = reveal && correct.has(key);
            const isWrong = reveal && on && !correct.has(key);
            let bg = colors.surface;
            let border = colors.border;
            if (isCorrect) {
              bg = colors.successBg;
              border = colors.success;
            } else if (isWrong) {
              bg = colors.errorBg;
              border = colors.error;
            } else if (on) {
              bg = colors.accentSoft;
              border = colors.tint;
            }
            return (
              <Pressable
                key={key}
                disabled={disabled}
                onPress={() => toggle(r, c)}
                style={[styles.matrixCell, { backgroundColor: bg, borderColor: border }]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                <Text style={{ color: on || isCorrect ? colors.tint : colors.textMuted, fontWeight: '700' }}>
                  {on || isCorrect ? '✓' : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

function ClozePrompt({
  data,
  value,
  onChange,
  disabled,
  reveal,
  colors,
}: {
  data: NonNullable<Question['clozeData']>;
  value: QuestionAnswerValue;
  onChange: (next: QuestionAnswerValue) => void;
  disabled: boolean;
  reveal: boolean;
  colors: ColorBag;
}) {
  const parts = splitClozeTemplate(data.template);
  const blanks = value.blankSelections.length
    ? value.blankSelections
    : data.blanks.map(() => -1);

  const setBlank = (blankIndex: number, optionIndex: number) => {
    const next = [...blanks];
    next[blankIndex] = optionIndex;
    onChange({ ...value, blankSelections: next });
  };

  return (
    <View style={styles.clozeRoot}>
      <Text style={[styles.clozeSentence, { color: colors.navy }]}>
        {parts.map((p, i) => {
          if (p.type === 'text') {
            return (
              <Text key={`t-${i}`} style={{ color: colors.navy }}>
                {p.value}
              </Text>
            );
          }
          const selected = blanks[p.index];
          const label =
            selected >= 0 ? data.blanks[p.index]?.options[selected] ?? '…' : 'Select…';
          const ok = reveal && selected === data.blanks[p.index]?.correctIndex;
          const bad = reveal && selected >= 0 && !ok;
          return (
            <Text
              key={`b-${i}`}
              style={{
                color: ok ? colors.success : bad ? colors.error : colors.tint,
                fontWeight: '700',
                textDecorationLine: 'underline',
              }}
            >
              {` ${label} `}
            </Text>
          );
        })}
      </Text>
      {data.blanks.map((blank, bi) => (
        <View key={`blank-${bi}`} style={styles.blankBlock}>
          <Text style={[styles.blankLabel, { color: colors.textMuted }]}>Blank {bi + 1}</Text>
          <View style={styles.choices}>
            {blank.options.map((opt, oi) => {
              const on = blanks[bi] === oi;
              const isCorrect = reveal && oi === blank.correctIndex;
              const isWrong = reveal && on && oi !== blank.correctIndex;
              return (
                <ChoiceRow
                  key={`opt-${bi}-${oi}`}
                  letter={String.fromCharCode(65 + oi)}
                  label={opt}
                  selected={on}
                  correct={isCorrect}
                  wrong={isWrong}
                  disabled={disabled}
                  colors={colors}
                  onPress={() => setBlank(bi, oi)}
                />
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

function ChoiceRow({
  letter,
  label,
  selected,
  correct,
  wrong,
  disabled,
  colors,
  onPress,
  multi = false,
}: {
  letter: string;
  label: string;
  selected: boolean;
  correct: boolean;
  wrong: boolean;
  disabled: boolean;
  colors: ColorBag;
  onPress: () => void;
  multi?: boolean;
}) {
  let borderColor = colors.border;
  let backgroundColor = colors.surface;
  let letterBg = colors.accentSoft;
  let letterColor = colors.tint;
  if (correct) {
    borderColor = colors.success;
    backgroundColor = colors.successBg;
    letterBg = colors.success;
    letterColor = '#FFFFFF';
  } else if (wrong) {
    borderColor = colors.error;
    backgroundColor = colors.errorBg;
    letterBg = colors.error;
    letterColor = '#FFFFFF';
  } else if (selected) {
    borderColor = colors.tint;
    backgroundColor = colors.accentSoft;
    letterBg = colors.tint;
    letterColor = '#FFFFFF';
  }

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.choice, shadow.soft, { borderColor, backgroundColor }]}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ selected, checked: selected }}
    >
      <View style={[styles.choiceLetterWrap, multi && styles.choiceSquare, { backgroundColor: letterBg }]}>
        <Text style={[styles.choiceLetter, { color: letterColor }]}>{letter}</Text>
      </View>
      <Text style={[styles.choiceText, { color: colors.navy }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  formatRow: { gap: spacing.xs },
  formatBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },
  hint: { ...typography.caption },
  stem: {
    ...typography.body,
    fontSize: 17,
    lineHeight: 26,
    fontWeight: '600',
  },
  choices: { gap: spacing.sm },
  choice: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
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
    marginTop: 1,
  },
  choiceSquare: { borderRadius: 8 },
  choiceLetter: { fontWeight: '700', fontSize: 14 },
  choiceText: { flex: 1, ...typography.body, lineHeight: 24 },
  orderBox: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  orderTitle: { fontWeight: '700', fontSize: 14 },
  orderItem: { ...typography.body, lineHeight: 22 },
  clearLink: { fontWeight: '700', marginTop: spacing.xs },
  matrixWrap: { gap: spacing.sm },
  matrixHeaderRow: { flexDirection: 'row', gap: spacing.xs, alignItems: 'stretch' },
  matrixCorner: { width: 88 },
  matrixColHead: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 14,
    paddingHorizontal: 2,
  },
  matrixRowHead: {
    width: 88,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    paddingRight: 4,
    alignSelf: 'center',
  },
  matrixCell: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clozeRoot: { gap: spacing.md },
  clozeSentence: { ...typography.body, fontSize: 17, lineHeight: 28, fontWeight: '500' },
  blankBlock: { gap: spacing.sm },
  blankLabel: { ...typography.caption, fontWeight: '700' },
});
