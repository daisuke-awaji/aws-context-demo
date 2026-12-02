import type { AskEvent, AskRequest, Audit, Cell, Proposal, Role } from "@/api/schema";
import type { MockState } from "./store";

export const CURATION_ID = 42;

export type Step = { wait: number; event: Exclude<AskEvent, { type: "done" }> };

export const USERS: Record<Role, string> = {
  "foi-office": "foi-office/user01",
  accounting: "accounting/user02",
  contractor: "contractor/user03",
};

const curated = (s: MockState) => s.approved.includes(CURATION_ID);

const tool = (wait: number, name: string, args: string, ms: number): Step => ({
  wait,
  event: { type: "tool_call", name, args, ms },
});

function overdueBaseline(): Step[] {
  return [
    tool(300, "schema.describe", "disclosure.requests", 120),
    tool(500, "athena.query", "SELECT count(*) … WHERE decided_at > received_at + 30", 860),
    {
      wait: 200,
      event: {
        type: "source",
        kind: "sql",
        name: "SQL",
        ref: "… WHERE decided_at > received_at + 30",
        status: "ok",
      },
    },
    {
      wait: 400,
      event: {
        type: "answer",
        text: "受付日 + 30日 < 決定日 の件数を単純に集計しました。",
        value: 41,
        unit: "件",
        verdict: { tone: "bad", label: "過大計上" },
      },
    },
  ];
}

function overdueContext(s: MockState): Step[] {
  const c = curated(s);
  const steps: Step[] = [
    tool(250, "graph.search", "\"開示決定期限\"", 42),
    {
      wait: 150,
      event: {
        type: "source",
        kind: "glossary",
        name: "用語集",
        ref: "開示決定期限",
        status: "ok",
        note: "情報公開室 承認",
      },
    },
    tool(300, "graph.traverse", c ? "開示決定期限 → 延長 / 特例延長 / 補正" : "開示決定期限 → 延長 / 特例延長", 88),
    tool(500, "retrieve", "s3tables · s3", 640),
    {
      wait: 150,
      event: {
        type: "source",
        kind: "table",
        name: "S3 Tables",
        ref: c ? "requests · extensions · amendments" : "requests · extensions",
        status: "ok",
      },
    },
    {
      wait: 100,
      event: {
        type: "source",
        kind: "document",
        name: "S3",
        ref: c ? "情報公開事務の手引.pdf p.12, p.14" : "情報公開事務の手引.pdf p.12",
        status: "ok",
      },
    },
  ];
  if (c) {
    steps.push({
      wait: 100,
      event: {
        type: "source",
        kind: "proposal",
        name: "Proposal",
        ref: `#${CURATION_ID} で更新`,
        status: "ok",
      },
    });
  }
  steps.push({
    wait: 400,
    event: {
      type: "answer",
      text: c
        ? "業務ルールを適用し、補正に要した日数を除いて集計しました。"
        : "業務ルールを適用して集計しました。",
      value: c ? 4 : 6,
      unit: "件",
      verdict: { tone: "good", label: "業務ルールを適用" },
      rules: [
        "期限は請求日の翌日から起算して 30 日",
        "延長通知済みの案件は延長後の期限で判定",
        "特例延長の案件は別枠で集計（2件）",
        ...(c ? ["補正に要した日数は期間に算入しない"] : []),
      ],
    },
  });
  return steps;
}

function faq(s: MockState): Step[] {
  const c = curated(s);
  return [
    tool(250, "graph.search", "\"開示決定期限\"", 40),
    {
      wait: 150,
      event: {
        type: "source",
        kind: "glossary",
        name: "用語集",
        ref: "開示決定期限",
        status: "ok",
        note: c ? `#${CURATION_ID} で更新` : "情報公開室 承認",
      },
    },
    {
      wait: 500,
      event: {
        type: "answer",
        text:
          "原則として、請求があった日の翌日から 30 日以内に開示・不開示などを決定します。正当な理由がある場合は 30 日以内で延長することがあり、その際は書面でお知らせします。" +
          (c ? "請求書の補正をお願いした場合、補正に要した日数はこの 30 日に含まれません。" : ""),
        verdict: c
          ? { tone: "good", label: "補正の扱いを反映" }
          : { tone: "warn", label: "補正の扱いに触れていない" },
      },
    },
  ];
}

function trace(): Step[] {
  return [
    {
      wait: 200,
      event: { type: "graph", nodes: [{ id: "req", label: "Request R8-0123", tone: "info" }], edges: [] },
    },
    tool(250, "graph.search", "\"庁舎清掃 契約\"", 42),
    {
      wait: 200,
      event: {
        type: "graph",
        nodes: [{ id: "contract", label: "Contract", tone: "neutral" }],
        edges: [{ from: "req", to: "contract" }],
      },
    },
    tool(300, "graph.traverse", "depth=4", 88),
    {
      wait: 250,
      event: {
        type: "graph",
        nodes: [
          { id: "docs", label: "Document ×7", tone: "neutral" },
          { id: "dept", label: "Dept ×3", tone: "neutral" },
        ],
        edges: [
          { from: "contract", to: "docs" },
          { from: "contract", to: "dept" },
        ],
      },
    },
    {
      wait: 250,
      event: {
        type: "graph",
        nodes: [
          { id: "third", label: "ThirdParty ×2", tone: "warn" },
          { id: "retention", label: "Retention 5y", tone: "good" },
        ],
        edges: [
          { from: "docs", to: "third" },
          { from: "docs", to: "retention" },
        ],
      },
    },
    tool(400, "retrieve", "s3tables · s3 · sharepoint", 640),
    {
      wait: 200,
      event: {
        type: "graph",
        nodes: [{ id: "deadline", label: "Deadline 01/14", tone: "info" }],
        edges: [
          { from: "third", to: "deadline" },
          { from: "req", to: "deadline" },
        ],
      },
    },
    {
      wait: 400,
      event: {
        type: "answer",
        text: "請求 R8-0123 に関係する文書・所管課・第三者・期限を 1 回の呼び出しでたどりました。",
        metrics: [
          { label: "対象文書", value: "7" },
          { label: "所管課", value: "3" },
          { label: "意見照会", value: "2", tone: "warn" },
        ],
        items: [
          {
            title: "受託事業者などへの意見照会",
            detail: "見積内訳書・入札経過調書に第三者の情報",
            badge: "2社",
            tone: "warn",
          },
          {
            title: "会計課・管財課・総務課へ文書の提出依頼",
            detail: "委託契約書 / 仕様書 / 検査調書 ほか",
            badge: "3課",
          },
          {
            title: "保存期間の確認",
            detail: "文書管理規則 別表 · 5年",
            badge: "問題なし",
            tone: "good",
          },
        ],
      },
    },
  ];
}

type Doc = {
  name: string;
  dept: string;
  reason: string;
  contractorVisible: boolean;
};

const DOCS: Doc[] = [
  { name: "委託契約書", dept: "会計課", reason: "なし", contractorVisible: true },
  { name: "仕様書", dept: "管財課", reason: "なし", contractorVisible: true },
  { name: "見積内訳書", dept: "会計課", reason: "法人の競争上の利益", contractorVisible: false },
  { name: "業務完了報告書", dept: "管財課", reason: "なし", contractorVisible: true },
  { name: "従事者名簿", dept: "管財課", reason: "個人情報", contractorVisible: false },
  { name: "検査調書", dept: "会計課", reason: "なし", contractorVisible: false },
  { name: "入札経過調書", dept: "総務課", reason: "法人の競争上の利益", contractorVisible: false },
];

export type AccessView = {
  rows: Cell[][];
  hidden: number;
  masked: boolean;
  text: string;
  sources: Extract<Step["event"], { type: "source" }>[];
};

export function accessView(role: Role): AccessView {
  const redacted: Cell = { redacted: true };
  if (role === "foi-office") {
    return {
      rows: DOCS.map((d) => [d.name, d.dept, d.reason]),
      hidden: 0,
      masked: false,
      text: "情報公開室の権限では、すべての対象文書と不開示候補を表示できます。",
      sources: [
        { type: "source", kind: "policy", name: "Lake Formation", ref: "review.reason", status: "ok", note: "allow" },
        { type: "source", kind: "table", name: "S3 Tables", ref: "documents", status: "ok", note: "7 rows" },
        { type: "source", kind: "document", name: "SharePoint", ref: "見積内訳書.xlsx", status: "ok", note: "ACL allow" },
      ],
    };
  }
  if (role === "accounting") {
    const rows = DOCS.filter((d) => d.dept === "会計課");
    return {
      rows: rows.map((d) => [d.name, d.dept, d.reason]),
      hidden: DOCS.length - rows.length,
      masked: false,
      text: `会計課の権限では、所管する ${rows.length} 文書だけを表示できます。`,
      sources: [
        { type: "source", kind: "policy", name: "Lake Formation", ref: "review.reason", status: "ok", note: "allow" },
        { type: "source", kind: "policy", name: "Row filter", ref: "dept = '会計課'", status: "filtered", note: `${DOCS.length - rows.length} rows hidden` },
        { type: "source", kind: "document", name: "SharePoint", ref: "見積内訳書.xlsx", status: "ok", note: "ACL allow" },
      ],
    };
  }
  const rows = DOCS.filter((d) => d.contractorVisible);
  return {
    rows: rows.map((d) => [d.name, d.dept, redacted]),
    hidden: DOCS.length - rows.length,
    masked: true,
    text: `委託先の権限では、不開示候補の判断と ${DOCS.length - rows.length} 文書は表示できません。`,
    sources: [
      { type: "source", kind: "policy", name: "Lake Formation", ref: "review.reason", status: "deny", note: "deny" },
      { type: "source", kind: "policy", name: "Row filter", ref: "contractor_visible = true", status: "filtered", note: `${DOCS.length - rows.length} rows hidden` },
      { type: "source", kind: "document", name: "SharePoint", ref: "見積内訳書.xlsx", status: "deny", note: "ACL deny" },
    ],
  };
}

function access(role: Role): Step[] {
  const v = accessView(role);
  return [
    tool(250, "graph.search", "\"R8-0123 対象文書\"", 45),
    tool(400, "retrieve", "s3tables · sharepoint", 520),
    ...v.sources.map((event) => ({ wait: 150, event })),
    {
      wait: 400,
      event: {
        type: "answer",
        text: v.text,
        table: { columns: ["文書", "所管", "不開示候補"], rows: v.rows },
      },
    },
  ];
}

export function buildScenario(req: AskRequest, state: MockState): Step[] {
  switch (req.scenario) {
    case "overdue-count":
      return req.agent === "baseline" ? overdueBaseline() : overdueContext(state);
    case "faq-decision-date":
      return faq(state);
    case "trace-request":
      return trace();
    case "access-docs":
      return access(req.role);
  }
}

export function buildAudit(requestId: string, req: AskRequest, steps: Step[]): Audit {
  const sources = steps.flatMap((s) => (s.event.type === "source" ? [s.event] : []));
  const tools = steps.flatMap((s) => (s.event.type === "tool_call" ? [s.event] : []));
  const parts = [`${sources.length} sources`];
  if (req.scenario === "access-docs") {
    const v = accessView(req.role);
    if (v.masked) parts.push("1 column masked");
    if (v.hidden) parts.push(`${v.hidden} rows filtered`);
  }
  return {
    requestId,
    user: USERS[req.role],
    role: req.role,
    summary: parts.join(" · "),
    steps: [
      ...tools.map((t) => ({ name: t.name, detail: t.args, ms: t.ms })),
      ...sources.map((s) => ({ name: `source:${s.status}`, detail: `${s.name} ${s.ref}`, ms: 0 })),
    ],
  };
}

const PROPOSALS: Omit<Proposal, "status">[] = [
  {
    id: CURATION_ID,
    title: "開示決定期限に補正期間の扱いを追加",
    term: "開示決定期限",
    author: "情報公開室 担当者",
    origin: "trace req_91c2",
    diff: [
      { op: " ", text: "term: 開示決定期限" },
      { op: " ", text: "  rule: 請求日の翌日から 30 日" },
      { op: "+", text: "  rule: 補正に要した日数は期間に算入しない" },
      { op: "+", text: "  source: 情報公開事務の手引 p.14" },
    ],
  },
  {
    id: 41,
    title: "「特例延長」に同義語を追加",
    term: "特例延長",
    author: "情報公開室 担当者",
    origin: "feedback fb_0c71",
    diff: [
      { op: " ", text: "term: 特例延長" },
      { op: "+", text: "  synonym: 期限の特例" },
    ],
  },
  {
    id: 40,
    title: "「開示請求」と「保有個人情報開示請求」を同一視",
    term: "開示請求",
    author: "会計課 職員",
    origin: "feedback fb_0b12",
    diff: [
      { op: " ", text: "term: 開示請求" },
      { op: "+", text: "  synonym: 保有個人情報開示請求" },
    ],
    note: "別の手続のため差し戻し",
  },
];

export function listProposals(state: MockState): Proposal[] {
  return PROPOSALS.map((p) => ({
    ...p,
    status: state.approved.includes(p.id)
      ? "approved"
      : state.rejected.includes(p.id)
        ? "rejected"
        : "pending",
  }));
}

export function evalScores(state: MockState) {
  return {
    total: 20,
    scores: [
      { label: "baseline", value: 45 },
      { label: "+context", value: 85 },
      { label: "+curation", value: curated(state) ? 95 : null },
    ],
  };
}
