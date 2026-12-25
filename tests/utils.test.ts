import assert from "node:assert/strict";
import test from "node:test";
import { average, formatTime, MAX_RESUME_BYTES, resumeError } from "../src/lib/utils.ts";
import { readEvents, takeSentences } from "../src/lib/stream.ts";

test("resume validation", () => {
  assert.equal(resumeError({ name: "CV.PDF", size: 100 }), null);
  assert.match(resumeError({ name: "cv.doc", size: 100 })!, /PDF or DOCX/);
  assert.equal(resumeError({ name: "cv.docx", size: 100 }), null);
  assert.match(resumeError({ name: "cv.pdf", size: 0 })!, /empty/);
  assert.match(resumeError({ name: "cv.pdf", size: MAX_RESUME_BYTES + 1 })!, /5 MB/);
});

test("formatting and averages", () => {
  assert.equal(formatTime(0), "00:00");
  assert.equal(formatTime(605), "10:05");
  assert.equal(average([70, 81]), 76);
  assert.equal(average([]), 0);
});

test("speech is split into sentences and events into lines, across chunk edges", async () => {
  assert.deepEqual(takeSentences("Hello there. How did you 2.5x it? And"), [["Hello there.", "How did you 2.5x it?"], " And"]);
  assert.deepEqual(takeSentences("अच्छा। अब बताइए"), [["अच्छा।"], " अब बताइए"]);
  const chunks = ['{"a":1}\n{"a"', ':2}\n'];
  const body = new ReadableStream({ start(c) { chunks.forEach((x) => c.enqueue(new TextEncoder().encode(x))); c.close(); } });
  const got: unknown[] = [];
  await readEvents(body, (e) => got.push(e));
  assert.deepEqual(got, [{ a: 1 }, { a: 2 }]);
});
