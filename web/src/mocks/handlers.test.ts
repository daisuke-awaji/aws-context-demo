import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { api, configureApi } from "@/api/client";
import type { AskEvent, AskRequest } from "@/api/schema";
import { CURATION_ID } from "./fixtures";
import { createHandlers } from "./handlers";
import { createStore } from "./store";

const store = createStore();
const server = setupServer(...createHandlers({ store, speed: 0, base: "http://localhost" }));
const BASE = "http://localhost";

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  configureApi({ baseUrl: BASE });
});
afterEach(() => store.reset());
afterAll(() => server.close());

async function run(req: Partial<AskRequest>) {
  const events: AskEvent[] = [];
  for await (const e of api.ask({
    scenario: "overdue-count",
    question: "q",
    agent: "context",
    role: "foi-office",
    ...req,
  }))
    events.push(e);
  return events;
}

const answerOf = (events: AskEvent[]) => {
  const a = events.find((e) => e.type === "answer");
  if (a?.type !== "answer") throw new Error("no answer");
  return a;
};

describe("/api/ask", () => {
  it("Baseline は 41 件、Context は 6 件を返し、最後に done が来る", async () => {
    const base = await run({ agent: "baseline" });
    const ctx = await run({});
    expect(answerOf(base).value).toBe(41);
    expect(answerOf(ctx).value).toBe(6);
    expect(ctx.at(-1)?.type).toBe("done");
  });

  it("Proposal #42 を承認すると Context の答えが 4 件になり、FAQ も補正に触れる", async () => {
    const before = answerOf(await run({ scenario: "faq-decision-date", agent: "faq" }));
    expect(before.text).not.toContain("補正");
    await api.approve(CURATION_ID);
    expect(answerOf(await run({})).value).toBe(4);
    const after = answerOf(await run({ scenario: "faq-decision-date", agent: "faq" }));
    expect(after.text).toContain("補正に要した日数");
  });

  it.each([
    ["foi-office", 7, false],
    ["accounting", 3, false],
    ["contractor", 3, true],
  ] as const)("Access: %s は %i 行、マスク=%s", async (role, rows, masked) => {
    const events = await run({ scenario: "access-docs", role });
    const table = answerOf(events).table!;
    expect(table.rows).toHaveLength(rows);
    expect(table.rows.some((r) => typeof r[2] !== "string")).toBe(masked);
  });

  it("回答の経路を監査 API で取得できる", async () => {
    const events = await run({ scenario: "access-docs", role: "contractor" });
    const done = events.at(-1);
    if (done?.type !== "done") throw new Error("no done");
    const audit = await api.audit(done.requestId);
    expect(audit.user).toBe("contractor/user03");
    expect(audit.summary).toContain("4 rows filtered");
  });

  it("Trace はグラフを段階的に送り、ノードの ID が重複しない", async () => {
    const graphs = (await run({ scenario: "trace-request" })).filter((e) => e.type === "graph");
    expect(graphs.length).toBeGreaterThan(1);
    const ids = graphs.flatMap((g) => (g.type === "graph" ? g.nodes.map((n) => n.id) : []));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("不正なリクエストは 400", async () => {
    const res = await fetch(`${BASE}/api/ask`, { method: "POST", body: "{}" });
    expect(res.status).toBe(400);
  });
});

describe("提案と評価", () => {
  it("承認済みの提案をもう一度承認すると 409", async () => {
    await api.approve(CURATION_ID);
    await expect(api.approve(CURATION_ID)).rejects.toMatchObject({ status: 409 });
  });

  it("評価は承認前は +curation が null、承認後は 95", async () => {
    expect((await api.runEval()).scores[2].value).toBeNull();
    await api.approve(CURATION_ID);
    expect((await api.runEval()).scores[2].value).toBe(95);
  });

  it("リセットで初期状態に戻る", async () => {
    await api.approve(CURATION_ID);
    await api.reset();
    const p = (await api.proposals()).find((x) => x.id === CURATION_ID);
    expect(p?.status).toBe("pending");
  });
});
