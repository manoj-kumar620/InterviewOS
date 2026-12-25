import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { createGemini, type Gemini, type Part } from "./gemini.ts";
import type { Usage } from "./usage.ts";

export type Client = Anthropic | Gemini;

/** Gemini when its key is set (it has a free tier), otherwise Claude. */
export function createClient(usage?: Usage): Client {
  // || so that a blank line in .env.local counts as unset.
  const gemini = process.env.GEMINI_API_KEY || "";
  if (gemini) return createGemini(gemini, undefined, undefined, usage);
  const claude = new Anthropic({ timeout: 90_000, maxRetries: 1 });
  if (usage) meters.set(claude, usage);
  return claude;
}

const meters = new WeakMap<Anthropic, Usage>();
function countClaude(client: Anthropic, used: Anthropic.Beta.BetaUsage) {
  const usage = meters.get(client);
  if (!usage) return;
  usage.input += used.input_tokens + (used.cache_creation_input_tokens ?? 0) + (used.cache_read_input_tokens ?? 0);
  usage.output += used.output_tokens;
}

// Shared by every Claude call. If safety classifiers decline, the API retries on its recommended fallback model.
const modelDefaults = {
  model: "claude-opus-5-6",
  betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[],
  fallbacks: "default" as const,
};

const toParts = (content: string | Anthropic.Beta.BetaContentBlockParam[]): Part[] =>
  typeof content === "string" ? [{ text: content }] : content.map((block) => {
    if (block.type === "text") return { text: block.text };
    if (block.type === "document" && block.source.type === "base64") return { inlineData: { mimeType: block.source.media_type, data: block.source.data } };
    throw new Error(`Unsupported content: ${block.type}`);
  });

/** A reply that matches the schema, or an error. */
export async function askJson<T extends z.ZodType>(client: Client, schema: T, system: string, content: string | Anthropic.Beta.BetaContentBlockParam[]): Promise<z.infer<T>> {
  if (!(client instanceof Anthropic)) {
    const jsonSchema: Record<string, unknown> = z.toJSONSchema(schema);
    delete jsonSchema.$schema;
    return schema.parse(await client.json(system, toParts(content), jsonSchema));
  }
  const response = await client.beta.messages.parse({
    ...modelDefaults,
    max_tokens: 16000,
    system,
    messages: [{ role: "user", content }],
    output_config: { effort: "medium", format: betaZodOutputFormat(schema) },
  });
  countClaude(client, response.usage);
  if (response.stop_reason !== "end_turn" || !response.parsed_output) throw new Error(`No usable reply (${response.stop_reason})`);
  return response.parsed_output as z.infer<T>;
}

/** Yields a short reply as it is written. Throws if it did not complete. */
export async function* streamText(client: Client, system: string, content: string): AsyncGenerator<{ text: string } | { restart: true }> {
  if (!(client instanceof Anthropic)) {
    for await (const text of client.stream(system, content)) yield { text };
    return;
  }
  const stream = client.beta.messages.stream({
    ...modelDefaults,
    max_tokens: 4000,
    system,
    messages: [{ role: "user", content }],
    output_config: { effort: "low" },
  });
  for await (const event of stream) {
    // A fallback model starts the reply again from the beginning.
    if (event.type === "content_block_start" && event.content_block.type === "fallback") yield { restart: true };
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield { text: event.delta.text };
  }
  const final = await stream.finalMessage();
  countClaude(client, final.usage);
  if (final.stop_reason !== "end_turn") throw new Error(`The reply did not complete (${final.stop_reason})`);
}
