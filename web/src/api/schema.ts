import { z } from "zod";

export const Agent = z.enum(["baseline", "context", "faq"]);
export type Agent = z.infer<typeof Agent>;

export const Role = z.enum(["foi-office", "accounting", "contractor"]);
export type Role = z.infer<typeof Role>;

export const ScenarioId = z.enum([
  "overdue-count",
  "trace-request",
  "access-docs",
  "faq-decision-date",
]);
export type ScenarioId = z.infer<typeof ScenarioId>;

export const AskRequest = z.object({
  scenario: ScenarioId,
  question: z.string().min(1).max(500),
  agent: Agent,
  role: Role,
});
export type AskRequest = z.infer<typeof AskRequest>;

export const Tone = z.enum(["good", "bad", "warn", "info", "neutral"]);
export type Tone = z.infer<typeof Tone>;

export const SourceStatus = z.enum(["ok", "deny", "masked", "filtered"]);
export type SourceStatus = z.infer<typeof SourceStatus>;

export const ToolCallEvent = z.object({
  type: z.literal("tool_call"),
  name: z.string(),
  args: z.string(),
  ms: z.number().nonnegative(),
});

export const SourceEvent = z.object({
  type: z.literal("source"),
  kind: z.enum(["glossary", "table", "document", "sql", "policy", "proposal"]),
  name: z.string(),
  ref: z.string(),
  status: SourceStatus,
  note: z.string().optional(),
});

export const GraphNode = z.object({
  id: z.string(),
  label: z.string(),
  tone: Tone,
});
export type GraphNode = z.infer<typeof GraphNode>;

export const GraphEdge = z.object({ from: z.string(), to: z.string() });
export type GraphEdge = z.infer<typeof GraphEdge>;

export const GraphEvent = z.object({
  type: z.literal("graph"),
  nodes: z.array(GraphNode),
  edges: z.array(GraphEdge),
});

export const Cell = z.union([z.string(), z.object({ redacted: z.literal(true) })]);
export type Cell = z.infer<typeof Cell>;

export const AnswerEvent = z.object({
  type: z.literal("answer"),
  text: z.string(),
  value: z.number().optional(),
  unit: z.string().optional(),
  verdict: z.object({ tone: Tone, label: z.string() }).optional(),
  rules: z.array(z.string()).optional(),
  metrics: z
    .array(z.object({ label: z.string(), value: z.string(), tone: Tone.optional() }))
    .optional(),
  items: z
    .array(
      z.object({
        title: z.string(),
        detail: z.string(),
        badge: z.string(),
        tone: Tone.optional(),
      }),
    )
    .optional(),
  table: z.object({ columns: z.array(z.string()), rows: z.array(z.array(Cell)) }).optional(),
});

export const DoneEvent = z.object({
  type: z.literal("done"),
  requestId: z.string(),
  totalMs: z.number().nonnegative(),
});

export const ErrorEvent = z.object({
  type: z.literal("error"),
  message: z.string(),
});

export const AskEvent = z.discriminatedUnion("type", [
  ToolCallEvent,
  SourceEvent,
  GraphEvent,
  AnswerEvent,
  DoneEvent,
  ErrorEvent,
]);
export type AskEvent = z.infer<typeof AskEvent>;
export type ToolCallEvent = z.infer<typeof ToolCallEvent>;
export type SourceEvent = z.infer<typeof SourceEvent>;
export type GraphEvent = z.infer<typeof GraphEvent>;
export type AnswerEvent = z.infer<typeof AnswerEvent>;
export type DoneEvent = z.infer<typeof DoneEvent>;

export const ProposalStatus = z.enum(["pending", "approved", "rejected"]);
export type ProposalStatus = z.infer<typeof ProposalStatus>;

export const Proposal = z.object({
  id: z.number().int(),
  title: z.string(),
  term: z.string(),
  status: ProposalStatus,
  author: z.string(),
  origin: z.string(),
  diff: z.array(z.object({ op: z.enum([" ", "+", "-"]), text: z.string() })),
  note: z.string().optional(),
});
export type Proposal = z.infer<typeof Proposal>;

export const ProposalList = z.object({ proposals: z.array(Proposal) });

export const EvalResult = z.object({
  total: z.number().int().positive(),
  scores: z.array(z.object({ label: z.string(), value: z.number().nullable() })),
});
export type EvalResult = z.infer<typeof EvalResult>;

export const Audit = z.object({
  requestId: z.string(),
  user: z.string(),
  role: Role,
  summary: z.string(),
  steps: z.array(z.object({ name: z.string(), detail: z.string(), ms: z.number() })),
});
export type Audit = z.infer<typeof Audit>;
