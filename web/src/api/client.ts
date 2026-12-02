import type { z } from "zod";
import {
  AskEvent,
  AskRequest,
  Audit,
  EvalResult,
  Proposal,
  ProposalList,
} from "./schema";
import { readSse } from "./sse";

type ApiConfig = { baseUrl: string; ready: () => Promise<void> };

let config: ApiConfig = { baseUrl: "", ready: async () => {} };

export function configureApi(next: Partial<ApiConfig>) {
  config = { ...config, ...next };
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  await config.ready();
  let res: Response;
  try {
    res = await fetch(config.baseUrl + path, init);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(`接続できませんでした: ${(e as Error).message}`);
  }
  if (!res.ok) throw new ApiError(`API エラー (${res.status})`, res.status);
  return res;
}

async function json<S extends z.ZodType>(schema: S, path: string, init?: RequestInit) {
  const res = await send(path, init);
  return schema.parse(await res.json()) as z.infer<S>;
}

const post = (body?: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
});

export async function* ask(req: AskRequest, signal?: AbortSignal): AsyncGenerator<AskEvent> {
  const res = await send("/api/ask", { ...post(AskRequest.parse(req)), signal });
  if (!res.body) throw new ApiError("応答が空です");
  for await (const msg of readSse(res.body)) {
    let data: unknown;
    try {
      data = JSON.parse(msg.data);
    } catch {
      throw new ApiError(`イベントを読めませんでした: ${msg.event}`);
    }
    const parsed = AskEvent.safeParse(data);
    if (!parsed.success) throw new ApiError(`想定外のイベントです: ${msg.event}`);
    yield parsed.data;
  }
}

export const api = {
  ask,
  runEval: () => json(EvalResult, "/api/eval", post()),
  proposals: async () => (await json(ProposalList, "/api/proposals")).proposals,
  approve: (id: number) => json(Proposal, `/api/proposals/${id}/approve`, post()),
  reject: (id: number) => json(Proposal, `/api/proposals/${id}/reject`, post()),
  audit: (requestId: string) => json(Audit, `/api/audit/${encodeURIComponent(requestId)}`),
  reset: async () => {
    await send("/api/reset", post());
  },
};
