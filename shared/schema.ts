import { z } from "zod";

export const KeyPoint = z.object({
  title: z.string().describe("A short heading, 2 to 6 words."),
  text: z.string().describe("One or two short sentences. Plain text only."),
});

export const TableRow = z.object({
  label: z.string().describe("The row name, for example 'P/E ratio'."),
  values: z
    .array(z.string())
    .describe("One value for each column after the first one, in the same order."),
});

export const ComparisonTable = z.object({
  columns: z
    .array(z.string())
    .describe(
      "Column headers. The first one names the row labels (for example 'Metric'); the others name the things being compared.",
    ),
  rows: z.array(TableRow),
});

export const Source = z.object({
  title: z.string(),
  url: z.string(),
});

export const Answer = z.object({
  summary: z.string().describe("Two to four sentences. Plain text only."),
  keyPoints: z.array(KeyPoint).describe("Three to five points."),
  comparisonTable: ComparisonTable.optional().describe(
    "Only when the question compares two or more things.",
  ),
  followUpQuestions: z.array(z.string()).describe("Two or three short questions."),
  sources: z.array(Source).optional(),
});

export type Answer = z.infer<typeof Answer>;

export const answerJsonSchema = z.toJSONSchema(Answer);

export const AnswerRequest = z.object({
  question: z.string().trim().min(3).max(500),
});
