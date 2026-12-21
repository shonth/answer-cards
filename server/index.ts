import Fastify from "fastify";
import { AnswerRequest } from "../shared/schema.ts";
import { AnswerError, getAnswer } from "./gemini.ts";

const app = Fastify({
  logger: { level: "info", redact: ["req.headers.authorization", "req.headers.cookie"] },
  bodyLimit: 10_000,
});

app.get("/api/health", async () => ({ ok: true }));

app.post("/api/answer", async (request, reply) => {
  const body = AnswerRequest.safeParse(request.body);
  if (!body.success) {
    return reply.code(400).send({ error: "Send JSON like { \"question\": \"...\" } (3 to 500 characters)." });
  }

  try {
    return await getAnswer(body.data.question);
  } catch (err) {
    if (err instanceof AnswerError) {
      request.log.error({ kind: err.kind, cause: err.cause }, err.message);
      const status = { config: 500, rate_limited: 429, busy: 503, upstream: 502, invalid_output: 502 }[err.kind];
      return reply.code(status).send({ error: err.message, kind: err.kind });
    }
    throw err;
  }
});

const port = Number(process.env.PORT) || 8787;
await app.listen({ host: "127.0.0.1", port });
