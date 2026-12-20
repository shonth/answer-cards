# answer-cards

Ask a question. Gemini answers with structured JSON (summary, key points, a comparison table, follow-up questions, sources), and a web page shows each part as its own component.

Work in progress. Personal project, December 2026.

## Run the server

Needs Node.js 24 or newer and a Gemini API key from Google AI Studio.

```bash
npm install
cp .env.example .env   # then put your key after GEMINI_API_KEY=
npm run server
```

Google Search is off by default (`GEMINI_USE_SEARCH=false`), because the free API tier does not allow it. Turn it on in `.env` if your key has billing set up.

Try it:

```bash
curl -s -X POST localhost:8787/api/answer \
  -H 'content-type: application/json' \
  -d '{"question":"Compare Apple and Microsoft stock this year."}'
```

## How it works

- `shared/schema.ts`: one Zod schema. The server sends it to Gemini as a JSON schema and uses it again to check the answer.
- `server/gemini.ts`: calls Gemini with Google Search turned on, checks the JSON, cleans the text, and takes sources from the search data.
- `server/clean.ts`: removes citation links like `[1](https://...)` that Google Search adds inside the text.
- `server/index.ts`: a small Fastify server with `POST /api/answer`. It only listens on localhost.
