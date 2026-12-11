import { Hono } from "hono";
import type { AppEnv } from "./env";
import { datasets } from "./routes/datasets";
import { ask } from "./routes/ask";
import { entries } from "./routes/entries";
import { charts } from "./routes/charts";
import { llmProvider } from "./llm";

const app = new Hono<AppEnv>().basePath("/api");

app.get("/health", (c) => c.json({ ok: true, llm: llmProvider(c.env) }));

app.route("/datasets", datasets);
app.route("/ask", ask);
app.route("/entries", entries);
app.route("/charts", charts);

app.notFound((c) => c.json({ error: "Not found" }, 404));

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message || "Internal error" }, 500);
});

// Everything outside /api/* is served from static assets (see wrangler.jsonc).
export default app;
