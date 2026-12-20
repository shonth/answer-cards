import type { Answer } from "../shared/schema.ts";

const MARKDOWN_LINK = /\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g;
const CITATION_MARK = /\s?\[\d+(?:\s*,\s*\d+)*\]/g;
const BARE_URL = /\s?https?:\/\/\S+/g;

export function cleanText(text: string): string {
  return text
    .replace(MARKDOWN_LINK, (_match, label: string) => (/^\d+$/.test(label) ? "" : label))
    .replace(CITATION_MARK, "")
    .replace(BARE_URL, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();
}

export function hasLeftovers(text: string): boolean {
  return /\]\(https?:|https?:\/\/|\[\d+\]/.test(text);
}

export function cleanAnswer(answer: Answer): Answer {
  return {
    ...answer,
    summary: cleanText(answer.summary),
    keyPoints: answer.keyPoints.map((p) => ({ title: cleanText(p.title), text: cleanText(p.text) })),
    comparisonTable: answer.comparisonTable && {
      columns: answer.comparisonTable.columns.map(cleanText),
      rows: answer.comparisonTable.rows.map((r) => ({
        label: cleanText(r.label),
        values: r.values.map(cleanText),
      })),
    },
    followUpQuestions: answer.followUpQuestions.map(cleanText),
  };
}

export function countLeftovers(answer: Answer): number {
  const texts = [
    answer.summary,
    ...answer.keyPoints.flatMap((p) => [p.title, p.text]),
    ...(answer.comparisonTable?.rows.flatMap((r) => [r.label, ...r.values]) ?? []),
    ...answer.followUpQuestions,
  ];
  return texts.filter(hasLeftovers).length;
}
