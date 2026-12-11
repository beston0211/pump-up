export interface Env {
  DB: D1Database;
  AI?: Ai;
  /** Optional. When set, "Ask the data" uses Claude via the Anthropic API instead of Workers AI. */
  LLM_API_KEY?: string;
  /** Optional Claude model override (default claude-opus-5-5). */
  LLM_MODEL?: string;
  /** Optional Workers AI model override. */
  WORKERS_AI_MODEL?: string;
}

export type AppEnv = { Bindings: Env };
