# answer-cards

Ask a question. Gemini answers in a fixed JSON shape (summary, key points, comparison table, follow-up questions, sources), and a React page shows each part as its own component instead of one block of text.

Personal project, December 2026.

![answer-cards showing a comparison of Apple and Microsoft](docs/screenshot.png)

## How it works

1. The page sends the question to a small Node.js server. The API key stays on the server.
2. The server calls Gemini with a JSON schema (`responseJsonSchema`). The schema is one Zod definition in `shared/schema.ts`, used both to ask Gemini and to check the answer.
3. The server checks the JSON. Bad output returns a clear error instead of breaking the page.
4. The server cleans the text. With Google Search on, Gemini adds citation links like `[1](https://...)` inside the text, even when told not to. The server removes them and takes sources from the search metadata instead.
5. The page maps the answer to components. Each block is checked on its own, so one broken block is skipped and the rest still shows. Model text is rendered as text, never as HTML, and source links must be `http` or `https`.

| Path | What it does |
|---|---|
| `shared/schema.ts` | The answer schema (Zod), shared by server and page |
| `server/gemini.ts` | Gemini call, schema check, text cleanup, error types |
| `server/clean.ts` | Removes citation links and URLs from text fields |
| `server/index.ts` | Fastify server, `POST /api/answer`, listens on localhost only |
| `web/lib/view.ts` | Turns raw JSON into what the components show, block by block |
| `web/components/AnswerCards.tsx` | Summary, key points, table, follow-ups, sources, fallback |
| `eval/run_eval.py` | Sends 30 test questions to the server and scores the answers |
| `tests/` | Vitest tests for the cleaner, the mapping and the components |

## Run it

Needs Node.js 24 or newer and a Gemini API key from Google AI Studio.

```bash
npm install
cp .env.example .env   # put your key after GEMINI_API_KEY=
npm run server         # terminal 1, http://127.0.0.1:8787
npm run web            # terminal 2, http://127.0.0.1:5173
```

No key? Open `http://127.0.0.1:5173/?demo` to see a saved answer.

Google Search is off by default (`GEMINI_USE_SEARCH=false`), because the free API tier doesn't allow it. Turn it on in `.env` if your key has billing.

```bash
npm test            # Vitest
npm run typecheck
npm run eval        # needs the server running
```

Press Ctrl+C in each terminal to stop.

### If it doesn't work

- **"address already in use"**: an older server is still running. Stop it with Ctrl+C in its terminal, then start again.
- **"The free Gemini quota is used up for now"**: the free tier has a daily request limit. Try again later, or use `/?demo`.
- **"Can't reach the server"**: start `npm run server` before asking a question.

## Eval results

`eval/questions.json` has 30 questions: 10 comparisons, 10 explanations, 4 that need live data, and 6 edge cases (vague, off-topic, prompt injection, Spanish). Run on Dec 20, 2026 with `gemini-helium`, Google Search off.

| Check | Result |
|---|---|
| Answers that passed the schema | 22 of 22 answered |
| Not answered: free-tier quota (HTTP 429) | 8 |
| Citation links or URLs left in text | 0 |
| HTML tags in text | 0 |
| 3–5 key points | 22 of 22 |
| 2–3 follow-up questions | 22 of 22 |
| Table rows match the columns | 22 of 22 |
| Table on comparison questions | 10 of 10 |
| Table on other questions | 0 of 12 |
| Live-data questions with a made-up price | 0 of 2 |
| Time per answer | median 7.3 s (first call 59.5 s) |

The 8 unanswered questions hit the free tier's limit; most of the edge cases are among them. Re-run them with `python3 eval/run_eval.py --only <ids>` (the script prints the list). Full answers are in `eval/results.json`.

## What I learned

- Structured output alone didn't stop Google Search from adding citation links inside the text. Cleaning in code and taking sources from the search metadata did.
- Table rows as a list of lists were rejected by the schema checker. Rows as `{ label, values }` objects work, and are simpler to render.
- The first column header names the row labels, so each row has one value fewer than there are columns. The table code handles that, and pads or trims rows that don't match.
- Without live data, the model said so instead of making up prices.
- Free-tier errors (429 quota, 503 busy) need their own messages. "Request failed" isn't useful to the user or to the eval.

## Next

- Run the edge-case questions once the quota resets, and with Google Search on.
- Stream the answer so the summary shows before the table.
- Use a smaller Zod build in the browser (the page bundle is about 95 KB gzipped).
