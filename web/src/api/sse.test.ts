import { describe, expect, it } from "vitest";
import { encodeSse, readSse } from "./sse";

const streamOf = (...chunks: string[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      const enc = new TextEncoder();
      chunks.forEach((x) => c.enqueue(enc.encode(x)));
      c.close();
    },
  });

async function collect(s: ReadableStream<Uint8Array>) {
  const out = [];
  for await (const m of readSse(s)) out.push(m);
  return out;
}

describe("readSse", () => {
  it("チャンクの境界をまたぐメッセージを組み立てる", async () => {
    const msg = encodeSse("answer", { a: 1 });
    const out = await collect(streamOf(msg.slice(0, 7), msg.slice(7), encodeSse("done", {})));
    expect(out).toEqual([
      { event: "answer", data: '{"a":1}' },
      { event: "done", data: "{}" },
    ]);
  });

  it("CRLF・コメント・複数行 data を扱う", async () => {
    const out = await collect(streamOf(": ping\r\n\r\nevent: x\r\ndata: a\r\ndata: b\r\n\r\n"));
    expect(out).toEqual([{ event: "x", data: "a\nb" }]);
  });

  it("チャンクの境界で CR と LF が分かれても 1 つの改行として扱う", async () => {
    const out = await collect(streamOf("event: x\r", "\ndata: a\r", "\n\r\n"));
    expect(out).toEqual([{ event: "x", data: "a" }]);
  });

  it("末尾に空行がなくても最後のメッセージを返す", async () => {
    const out = await collect(streamOf("data: tail"));
    expect(out).toEqual([{ event: "message", data: "tail" }]);
  });
});
