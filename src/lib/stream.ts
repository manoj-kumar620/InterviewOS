/** Splits off the complete sentences of text that is still arriving. */
export function takeSentences(buffer: string): [string[], string] {
  const sentences = buffer.match(/[\s\S]*?[.?!।]+(?=\s)/g) ?? [];
  const used = sentences.join("").length;
  return [sentences.map((s) => s.trim()), buffer.slice(used)];
}

/** Calls back with each JSON object of a newline-delimited response. */
export async function readEvents<T>(body: ReadableStream<Uint8Array>, onEvent: (event: T) => void) {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (buffer + value).split("\n");
    buffer = lines.pop()!;
    for (const line of lines) if (line) onEvent(JSON.parse(line) as T);
  }
}
