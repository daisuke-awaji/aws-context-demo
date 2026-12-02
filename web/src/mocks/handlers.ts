import { http, HttpResponse } from "msw";
import { AskRequest, type Audit } from "@/api/schema";
import { encodeSse } from "@/api/sse";
import { buildAudit, buildScenario, evalScores, listProposals } from "./fixtures";
import type { MockStore } from "./store";

type Options = { store: MockStore; speed?: number; base?: string };

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (ms <= 0) return resolve();
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      reject(signal.reason);
    });
  });

const newId = () => `req_${Math.random().toString(16).slice(2, 6)}`;

export function createHandlers({ store, speed = 1, base = "" }: Options) {
  const audits = new Map<string, Audit>();

  const remember = (audit: Audit) => {
    audits.set(audit.requestId, audit);
    if (audits.size > 50) audits.delete(audits.keys().next().value!);
  };

  const decide = (id: number, to: "approved" | "rejected") => {
    const s = store.get();
    const p = listProposals(s).find((x) => x.id === id);
    if (!p) return HttpResponse.json({ message: "not found" }, { status: 404 });
    if (p.status !== "pending") return HttpResponse.json({ message: "already decided" }, { status: 409 });
    store.set({
      approved: to === "approved" ? [...s.approved, id] : s.approved,
      rejected: to === "rejected" ? [...s.rejected, id] : s.rejected,
    });
    return HttpResponse.json({ ...p, status: to });
  };

  return [
    http.post(`${base}/api/ask`, async ({ request }) => {
      const parsed = AskRequest.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return HttpResponse.json({ message: "invalid request" }, { status: 400 });
      const req = parsed.data;
      const steps = buildScenario(req, store.get());
      const requestId = newId();
      remember(buildAudit(requestId, req, steps));
      const enc = new TextEncoder();
      const signal = request.signal;
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          const started = Date.now();
          try {
            for (const step of steps) {
              await sleep(step.wait * speed, signal);
              controller.enqueue(enc.encode(encodeSse(step.event.type, step.event)));
            }
            controller.enqueue(
              enc.encode(encodeSse("done", { type: "done", requestId, totalMs: Date.now() - started })),
            );
            controller.close();
          } catch {
            controller.close();
          }
        },
      });
      return new HttpResponse(stream, {
        headers: { "content-type": "text/event-stream", "cache-control": "no-cache" },
      });
    }),

    http.post(`${base}/api/eval`, async ({ request }) => {
      await sleep(1500 * speed, request.signal);
      return HttpResponse.json(evalScores(store.get()));
    }),

    http.get(`${base}/api/proposals`, () => HttpResponse.json({ proposals: listProposals(store.get()) })),

    http.post<{ id: string }>(`${base}/api/proposals/:id/approve`, async ({ params, request }) => {
      await sleep(400 * speed, request.signal);
      return decide(Number(params.id), "approved");
    }),

    http.post<{ id: string }>(`${base}/api/proposals/:id/reject`, async ({ params, request }) => {
      await sleep(400 * speed, request.signal);
      return decide(Number(params.id), "rejected");
    }),

    http.get<{ id: string }>(`${base}/api/audit/:id`, ({ params }) => {
      const audit = audits.get(params.id);
      return audit ? HttpResponse.json(audit) : HttpResponse.json({ message: "not found" }, { status: 404 });
    }),

    http.post(`${base}/api/reset`, () => {
      store.reset();
      audits.clear();
      return new HttpResponse(null, { status: 204 });
    }),
  ];
}
