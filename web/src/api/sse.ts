export type SseMessage = { event: string; data: string };

export function encodeSse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function parseBlock(block: string): SseMessage | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith(":")) continue;
    const i = line.indexOf(":");
    const field = i === -1 ? line : line.slice(0, i);
    const value = i === -1 ? "" : line.slice(i + 1).replace(/^ /, "");
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
  }
  return data.length ? { event, data: data.join("\n") } : null;
}

export async function* readSse(body: ReadableStream<Uint8Array>): AsyncGenerator<SseMessage> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      buf = (buf + decoder.decode(value, { stream: !done })).replace(/\r\n|\r(?!$)/g, "\n");
      if (done) break;
      let i: number;
      while ((i = buf.indexOf("\n\n")) !== -1) {
        const msg = parseBlock(buf.slice(0, i));
        buf = buf.slice(i + 2);
        if (msg) yield msg;
      }
    }
    const tail = parseBlock(buf.replace(/\r$/, "").trim());
    if (tail) yield tail;
  } finally {
    reader.releaseLock();
  }
}
