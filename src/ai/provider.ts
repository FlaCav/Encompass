/**
 * Model-agnostic AI boundary.
 *
 * The app depends ONLY on this interface, never on a vendor SDK. Swap models by
 * swapping the implementation injected at startup — no app code changes.
 *
 * AI is used only at the edges (video ranking, free-text check-in parsing, "why"
 * explanations, plan-change summaries). The engine math stays AI-free. These are
 * low-creativity, structured tasks — a cheap model like Sonnet at low temperature
 * is the intended default. See docs/IMPLEMENTATION_PLAN.md.
 */
export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AICompleteOptions {
  temperature?: number; // default low (~0) — we want determinism, not creativity
  maxTokens?: number;
  /** When set, the provider should return JSON conforming to this (named) schema. */
  jsonSchemaName?: string;
}

export interface AIProvider {
  readonly id: string; // 'anthropic:sonnet' | 'openai:...' | 'mock'
  complete(messages: AIMessage[], opts?: AICompleteOptions): Promise<string>;
}

/** Default provider so the app runs with zero API keys during development. */
export class MockProvider implements AIProvider {
  readonly id = 'mock';
  async complete(messages: AIMessage[]): Promise<string> {
    const last = messages[messages.length - 1]?.content ?? '';
    return `[mock response] would process: ${last.slice(0, 80)}`;
  }
}

/**
 * Sketch of a real provider (NOT wired up — no network here). Phase 3+.
 *
 * export class AnthropicProvider implements AIProvider {
 *   readonly id = 'anthropic:sonnet';
 *   constructor(private apiKey: string, private model = 'claude-sonnet-4-6') {}
 *   async complete(messages, opts) {  // call the Messages API, low temperature  }
 * }
 */
