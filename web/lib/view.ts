import { Answer, ComparisonTable, KeyPoint, Source } from "../../shared/schema.ts";
import type { z } from "zod";

export type TableView = {
  labelHeader: string;
  valueHeaders: string[];
  rows: { label: string; values: string[] }[];
};

export type SourceView = { title: string; href: string };

export type AnswerView = {
  summary?: string;
  keyPoints: z.infer<typeof KeyPoint>[];
  table?: TableView;
  followUps: string[];
  sources: SourceView[];
  problems: string[];
};

export function safeHref(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

export function sourceTitle(title: string, href: string): string {
  const trimmed = title.trim();
  if (trimmed) return trimmed;
  return new URL(href).hostname.replace(/^www\./, "");
}

export function normalizeTable(table: z.infer<typeof ComparisonTable>): TableView | undefined {
  const [labelHeader = "", ...valueHeaders] = table.columns;
  if (valueHeaders.length === 0 || table.rows.length === 0) return undefined;
  return {
    labelHeader,
    valueHeaders,
    rows: table.rows.map((row) => ({
      label: row.label,
      values: valueHeaders.map((_, i) => row.values[i] ?? "—"),
    })),
  };
}

function pick<T>(schema: z.ZodType<T>, value: unknown): T | undefined {
  const result = schema.safeParse(value);
  return result.success ? result.data : undefined;
}

export function toAnswerView(raw: unknown): AnswerView {
  const full = Answer.safeParse(raw);
  const obj: Record<string, unknown> =
    full.success ? full.data : typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const problems: string[] = [];

  const summary = typeof obj.summary === "string" && obj.summary.trim() ? obj.summary : undefined;
  if (!summary) problems.push("summary");

  const keyPoints = Array.isArray(obj.keyPoints)
    ? obj.keyPoints.flatMap((p) => pick(KeyPoint, p) ?? [])
    : [];
  if (Array.isArray(obj.keyPoints) && keyPoints.length < obj.keyPoints.length) problems.push("keyPoints");

  let table: TableView | undefined;
  if (obj.comparisonTable !== undefined) {
    const parsed = pick(ComparisonTable, obj.comparisonTable);
    table = parsed && normalizeTable(parsed);
    if (!table) problems.push("comparisonTable");
  }

  const followUps = Array.isArray(obj.followUpQuestions)
    ? obj.followUpQuestions.filter((q): q is string => typeof q === "string" && q.trim() !== "")
    : [];

  const sources = Array.isArray(obj.sources)
    ? obj.sources.flatMap((s) => {
        const source = pick(Source, s);
        const href = source && safeHref(source.url);
        return source && href ? [{ title: sourceTitle(source.title, href), href }] : [];
      })
    : [];
  if (Array.isArray(obj.sources) && sources.length < obj.sources.length) problems.push("sources");

  return { summary, keyPoints, table, followUps, sources, problems };
}
