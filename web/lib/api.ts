export type AnswerMeta = {
  model: string;
  search: boolean;
  ms: number;
  leftoversBeforeClean: number;
  sourceOrigin: "search" | "model" | "none";
};

export type AnswerResponse = { answer: unknown; meta?: AnswerMeta };

export class ApiError extends Error {}

const MESSAGES: Record<string, string> = {
  config: "The server has no Gemini API key. Add it to the .env file and restart the server.",
  rate_limited: "The free Gemini quota is used up for now. Please try again later.",
  busy: "Gemini is busy right now. Please try again in a minute.",
  upstream: "Gemini didn't answer this time. Please try again.",
  invalid_output: "Gemini's answer didn't match the expected shape. Please try again.",
};

export async function fetchAnswer(question: string, signal: AbortSignal): Promise<AnswerResponse> {
  if (new URLSearchParams(location.search).has("demo")) {
    const res = await fetch("/demo-answer.json", { signal });
    return (await res.json()) as AnswerResponse;
  }

  let res: Response;
  try {
    res = await fetch("/api/answer", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question }),
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new ApiError("Can't reach the server. Is it running?");
  }

  const body = (await res.json().catch(() => ({}))) as { error?: string; kind?: string } & AnswerResponse;
  if (!res.ok) {
    throw new ApiError((body.kind && MESSAGES[body.kind]) || body.error || `Request failed (${res.status}).`);
  }
  return body;
}
