import { GoogleGenAI } from "@google/genai";
import { Answer, answerJsonSchema } from "../shared/schema.ts";
import { cleanAnswer, countLeftovers } from "./clean.ts";

const SYSTEM_INSTRUCTION = [
  "Answer the user's question as structured data for a web page.",
  "Return only plain text in all text fields.",
  "Do not put links, URLs, markdown, or citation markers like [1] inside any text field.",
  "Put sources only in the sources list.",
  "Include comparisonTable only when the question compares two or more things.",
].join(" ");

export type AnswerResult = {
  answer: Answer;
  meta: {
    model: string;
    search: boolean;
    ms: number;
    leftoversBeforeClean: number;
    searchQueries: string[];
    sourceOrigin: "search" | "model" | "none";
  };
};

export class AnswerError extends Error {
  readonly kind: "config" | "rate_limited" | "busy" | "upstream" | "invalid_output";
  constructor(kind: AnswerError["kind"], message: string, options?: ErrorOptions) {
    super(message, options);
    this.kind = kind;
  }
}

let client: GoogleGenAI | undefined;

function getClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    throw new AnswerError("config", "GEMINI_API_KEY is not set. Add it to the .env file.");
  }
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

function siteName(title: string | undefined, uri: string): string {
  if (title) return title;
  try {
    return new URL(uri).hostname.replace(/^www\./, "");
  } catch {
    return "Source";
  }
}

export async function getAnswer(question: string): Promise<AnswerResult> {
  const ai = getClient();
  const model = process.env.GEMINI_MODEL || "gemini-helium";
  const useSearch = process.env.GEMINI_USE_SEARCH === "true";
  const started = performance.now();

  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents: question,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        tools: useSearch ? [{ googleSearch: {} }] : undefined,
        responseMimeType: "application/json",
        responseJsonSchema: answerJsonSchema,
      },
    });
  } catch (err) {
    const status = (err as { status?: number }).status;
    if (status === 429) throw new AnswerError("rate_limited", "Gemini quota reached.", { cause: err });
    if (status === 503) throw new AnswerError("busy", "Gemini is busy right now.", { cause: err });
    throw new AnswerError("upstream", "The Gemini request failed.", { cause: err });
  }

  const ms = Math.round(performance.now() - started);
  const raw = response.text ?? "";

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new AnswerError("invalid_output", "The model did not return valid JSON.", { cause: err });
  }

  const checked = Answer.safeParse(parsed);
  if (!checked.success) {
    throw new AnswerError("invalid_output", "The model's JSON did not match the schema.", {
      cause: checked.error,
    });
  }

  const grounding = response.candidates?.[0]?.groundingMetadata;
  const searchSources = (grounding?.groundingChunks ?? [])
    .map((c) => c.web)
    .filter((w): w is { uri: string; title?: string } => Boolean(w?.uri))
    .map((w) => ({ title: siteName(w.title, w.uri), url: w.uri }));

  const uniqueSearchSources = [...new Map(searchSources.map((s) => [s.url, s])).values()];
  const modelSources = checked.data.sources ?? [];
  const sources = uniqueSearchSources.length > 0 ? uniqueSearchSources : modelSources;

  return {
    answer: { ...cleanAnswer(checked.data), sources },
    meta: {
      model,
      search: useSearch,
      ms,
      leftoversBeforeClean: countLeftovers(checked.data),
      searchQueries: grounding?.webSearchQueries ?? [],
      sourceOrigin: uniqueSearchSources.length > 0 ? "search" : modelSources.length > 0 ? "model" : "none",
    },
  };
}
