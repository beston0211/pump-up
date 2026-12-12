import Anthropic from "@anthropic-ai/sdk";
import type { Env } from "./env";

export type LlmProvider = "anthropic" | "workers-ai";

const DEFAULT_CLAUDE_MODEL = "claude-opus-5-5";
const DEFAULT_WORKERS_AI_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export function llmProvider(env: Env): LlmProvider | null {
  if (env.LLM_API_KEY) return "anthropic";
  if (env.AI) return "workers-ai";
  return null;
}

/**
 * One-shot text completion. Uses Claude when LLM_API_KEY is set, otherwise Workers AI.
 * Keep prompts small: this is called on the request path.
 */
export async function complete(env: Env, system: string, user: string, maxTokens = 1024): Promise<string> {
  const provider = llmProvider(env);
  if (provider === "anthropic") {
    const client = new Anthropic({ apiKey: env.LLM_API_KEY });
    const response = await client.beta.messages.create({
      model: env.LLM_MODEL || DEFAULT_CLAUDE_MODEL,
      max_tokens: maxTokens,
      // If the model declines, the API retries on a fallback model in the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{ role: "user", content: user }],
    });
    if (response.stop_reason === "refusal") throw new Error("The model declined to answer this question");
    return response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim();
  }

  if (provider === "workers-ai") {
    const model = (env.WORKERS_AI_MODEL || DEFAULT_WORKERS_AI_MODEL) as Parameters<Ai["run"]>[0];
    const result = (await env.AI!.run(model, {
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      max_tokens: maxTokens,
      temperature: 0, // same question, same answer
    } as never)) as { response?: unknown } | string;
    const text = typeof result === "string" ? result : result?.response;
    return (typeof text === "string" ? text : JSON.stringify(text ?? "")).trim();
  }

  throw new Error("No LLM configured: add the Workers AI binding or set LLM_API_KEY");
}
