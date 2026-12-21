import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnswerCards } from "./components/AnswerCards.tsx";
import { ApiError, fetchAnswer, type AnswerMeta } from "./lib/api.ts";
import { toAnswerView, type AnswerView } from "./lib/view.ts";

type State =
  | { status: "idle" }
  | { status: "loading"; question: string }
  | { status: "done"; question: string; view: AnswerView; meta?: AnswerMeta }
  | { status: "error"; question: string; message: string };

const EXAMPLES = [
  "Compare Apple and Microsoft as long-term investments.",
  "How does a 30-year fixed mortgage work?",
  "Index funds vs. ETFs: what's the difference?",
];

export function App() {
  const [input, setInput] = useState("");
  const [state, setState] = useState<State>({ status: "idle" });
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q");
    if (q) ask(q);
    return () => controller.current?.abort();
  }, []);

  async function ask(question: string) {
    const q = question.trim();
    if (q.length < 3) return;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setInput(q);
    setState({ status: "loading", question: q });
    try {
      const res = await fetchAnswer(q, ctrl.signal);
      setState({ status: "done", question: q, view: toAnswerView(res.answer), meta: res.meta });
    } catch (err) {
      if (ctrl.signal.aborted) return;
      const message = err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
      setState({ status: "error", question: q, message });
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    ask(input);
  }

  return (
    <main className="page">
      <header>
        <h1>answer-cards</h1>
        <p className="lede">Ask a question. Gemini answers in a fixed shape, and each part is shown as its own card.</p>
      </header>

      <form className="ask" onSubmit={onSubmit}>
        <label htmlFor="q" className="visually-hidden">Your question</label>
        <input
          id="q"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Compare Apple and Microsoft as long-term investments"
          maxLength={500}
          autoComplete="off"
        />
        <button type="submit" disabled={state.status === "loading" || input.trim().length < 3}>
          {state.status === "loading" ? "Asking…" : "Ask"}
        </button>
      </form>

      {state.status === "idle" && (
        <ul className="chips examples" aria-label="Example questions">
          {EXAMPLES.map((q) => (
            <li key={q}>
              <button type="button" className="chip" onClick={() => ask(q)}>{q}</button>
            </li>
          ))}
        </ul>
      )}

      <div aria-live="polite" className="status">
        {state.status === "loading" && <p className="loading">Asking Gemini… this usually takes 5–15 seconds.</p>}
        {state.status === "error" && (
          <div className="card error" role="alert">
            <p>{state.message}</p>
            <button type="button" onClick={() => ask(state.question)}>Try again</button>
          </div>
        )}
      </div>

      {state.status === "done" && (
        <>
          <AnswerCards view={state.view} onAsk={ask} />
          {new URLSearchParams(location.search).has("demo") ? (
            <p className="meta">Saved example answer from {state.meta?.model ?? "Gemini"} (demo mode, no API call).</p>
          ) : (
            state.meta && (
              <p className="meta">
                {state.meta.model} · {(state.meta.ms / 1000).toFixed(1)} s · Google Search {state.meta.search ? "on" : "off"}
              </p>
            )
          )}
        </>
      )}
    </main>
  );
}
