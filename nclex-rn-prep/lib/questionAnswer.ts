import type { ClozeData, MatrixGrid, Question, QuestionFormat } from '@/types';

export type QuestionAnswerValue = {
  selectedIndex: number | null;
  selectedIndexes: number[];
  selectedCells: [number, number][];
  blankSelections: number[];
};

export function emptyAnswer(): QuestionAnswerValue {
  return {
    selectedIndex: null,
    selectedIndexes: [],
    selectedCells: [],
    blankSelections: [],
  };
}

export function formatLabel(format?: QuestionFormat | string | null): string {
  switch (format) {
    case 'sata':
      return 'Select all that apply';
    case 'ordered':
      return 'Ordered response';
    case 'bowtie':
      return 'Bow-tie';
    case 'trend':
      return 'Trend';
    case 'matrix':
      return 'Matrix / grid';
    case 'cloze':
      return 'Cloze / drop-down';
    default:
      return 'Multiple choice';
  }
}

export function formatHint(format?: QuestionFormat | string | null): string {
  switch (format) {
    case 'sata':
    case 'bowtie':
    case 'trend':
      return 'Select every option that applies. Tap again to clear.';
    case 'ordered':
      return 'Tap choices in the correct clinical sequence. Tap Clear to restart.';
    case 'matrix':
      return 'Tap each cell that applies across the grid.';
    case 'cloze':
      return 'Choose the best option for each blank in the sentence.';
    default:
      return 'Choose the one best answer.';
  }
}

export function isAnswerComplete(
  format: QuestionFormat | string | undefined,
  value: QuestionAnswerValue,
  question: Pick<Question, 'choices' | 'matrixGrid' | 'clozeData'>
): boolean {
  const f = format ?? 'standard';
  if (f === 'matrix') {
    return value.selectedCells.length > 0;
  }
  if (f === 'cloze') {
    const blanks = question.clozeData?.blanks?.length ?? 0;
    return blanks > 0 && value.blankSelections.length === blanks && value.blankSelections.every((n) => n >= 0);
  }
  if (f === 'sata' || f === 'bowtie' || f === 'trend') {
    return value.selectedIndexes.length > 0;
  }
  if (f === 'ordered') {
    return value.selectedIndexes.length === (question.choices?.length ?? 0) && (question.choices?.length ?? 0) > 0;
  }
  return value.selectedIndex != null;
}

export function scoreLocalAnswer(
  question: Question,
  value: QuestionAnswerValue
): boolean {
  const format = question.format ?? 'standard';
  if (format === 'matrix' && question.matrixGrid) {
    return sameCellSet(question.matrixGrid.correctCells, value.selectedCells);
  }
  if (format === 'cloze' && question.clozeData) {
    return question.clozeData.blanks.every((b, i) => value.blankSelections[i] === b.correctIndex);
  }
  const expected =
    question.correctIndexes && question.correctIndexes.length > 0
      ? question.correctIndexes
      : [question.correctIndex];
  if (format === 'sata' || format === 'bowtie' || format === 'trend') {
    return sameNumberSet(expected, value.selectedIndexes);
  }
  if (format === 'ordered') {
    return (
      value.selectedIndexes.length === expected.length &&
      value.selectedIndexes.every((n, i) => n === expected[i])
    );
  }
  return value.selectedIndex === question.correctIndex;
}

function sameNumberSet(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const as = [...a].sort((x, y) => x - y);
  const bs = [...b].sort((x, y) => x - y);
  return as.every((n, i) => n === bs[i]);
}

function sameCellSet(a: [number, number][], b: [number, number][]): boolean {
  if (a.length !== b.length) return false;
  const key = (c: [number, number]) => `${c[0]}:${c[1]}`;
  const as = new Set(a.map(key));
  return b.every((c) => as.has(key(c))) && as.size === b.length;
}

export function splitClozeTemplate(template: string): Array<{ type: 'text'; value: string } | { type: 'blank'; index: number }> {
  const parts: Array<{ type: 'text'; value: string } | { type: 'blank'; index: number }> = [];
  const re = /\{\{(\d+)\}\}/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(template))) {
    if (m.index > last) {
      parts.push({ type: 'text', value: template.slice(last, m.index) });
    }
    parts.push({ type: 'blank', index: Number(m[1]) });
    last = m.index + m[0].length;
  }
  if (last < template.length) {
    parts.push({ type: 'text', value: template.slice(last) });
  }
  return parts;
}

export type { ClozeData, MatrixGrid };
