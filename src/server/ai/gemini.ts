/** The few Gemini calls this app needs, over the REST API. */
import type { Usage } from "./usage.ts";

export type Part = { text: string } | { inlineData: { mimeType: string; data: string } };
type Counts = { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
type Chunk = { usageMetadata?: Counts; candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[] };

export class GeminiError extends Error {
  kind: "auth" | "busy" | "other";
  constructor(status: number, body: string) {
    super(`Gemini request failed with ${status}: ${body.slice(0, 300)}`);
    this.kind = status === 401 || status === 403 || body.includes("API_KEY_INVALID") ? "auth" : status === 429 || status === 503 ? "busy" : "other";
  }
}

const textOf = (chunk: Chunk) => (chunk.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");

export function createGemini(apiKey: string, send: typeof fetch = fetch, pause = (ms: number) => new Promise((r) => setTimeout(r, ms)), usage: Usage = { input: 0, output: 0 }) {
  const model = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
  const base = process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";
  let queue: Promise<unknown> = Promise.resolve();

  // ponytail: fixed limits for a fast model; a slower GEMINI_MODEL would need longer ones.
  const count = (c?: Counts) => {
    usage.input += c?.promptTokenCount ?? 0;
    usage.output += (c?.candidatesTokenCount ?? 0) + (c?.thoughtsTokenCount ?? 0);
  };

  // ponytail: a request that timed out reports no tokens, so it is not counted.
  async function call(method: string, system: string, parts: Part[], config: object, limit: number) {
    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await send(`${base}/v1beta/models/${model}:${method}`, {
          method: "POST",
          headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts }], generationConfig: config }),
          signal: AbortSignal.timeout(limit),
        });
      } catch (error) {
        // Now and then a request is simply never answered, while the next one takes seconds.
        if (attempt >= 2 || (error as Error).name !== "TimeoutError") throw error;
        continue;
      }
      if (response.ok) return response;
      const body = await response.text();
      // The free tier has a per-minute limit; wait as long as it asks, within reason.
      const wait = Number(body.match(/"retryDelay":\s*"(\d+)/)?.[1] ?? 5);
      if (attempt >= 2 || ![429, 500, 503].includes(response.status) || wait > 40) throw new GeminiError(response.status, body);
      await pause((wait + 1) * 1000);
    }
  }

  return {
    /** One request at a time, so scoring a whole interview does not trip the free tier's limit. */
    json(system: string, parts: Part[], schema: object): Promise<unknown> {
      const next = queue.then(async () => {
        const chunk = (await (await call("generateContent", system, parts, { responseMimeType: "application/json", responseJsonSchema: schema, maxOutputTokens: 16000 }, 30_000)).json()) as Chunk;
        count(chunk.usageMetadata);
        const reason = chunk.candidates?.[0]?.finishReason;
        if (reason !== "STOP") throw new Error(`No usable reply (${reason ?? "blocked"})`);
        return JSON.parse(textOf(chunk)) as unknown;
      });
      queue = next.catch(() => {});
      return next;
    },
    async *stream(system: string, text: string): AsyncGenerator<string> {
      // Gemini 3 models take a thinking level; a low one keeps the spoken reply quick.
      const config = { maxOutputTokens: 4000, ...(model.startsWith("gemini-3") && { thinkingConfig: { thinkingLevel: "low" } }) };
      const response = await call("streamGenerateContent?alt=sse", system, [{ text }], config, 15_000);
      const decoder = new TextDecoder();
      let buffer = "", finish = "";
      let counts: Counts | undefined; // running totals, so only the last one is added
      for await (const bytes of response.body as unknown as AsyncIterable<Uint8Array>) {
        buffer += decoder.decode(bytes, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const chunk = JSON.parse(line.slice(5)) as Chunk;
          counts = chunk.usageMetadata ?? counts;
          finish = chunk.candidates?.[0]?.finishReason ?? finish;
          const piece = textOf(chunk);
          if (piece) yield piece;
        }
      }
      count(counts);
      if (finish !== "STOP") throw new Error(`The reply did not complete (${finish || "cut off"})`);
    },
  };
}
export type Gemini = ReturnType<typeof createGemini>;
