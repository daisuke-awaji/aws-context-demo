"use client";

import { ToolLog } from "@/components/AnswerCard";
import { Graph, layout } from "@/components/Graph";
import { Button, Card, cx, ErrorNote, Label, Pill, Spinner } from "@/components/ui";
import { toneText } from "@/lib/tone";
import { useAsk } from "@/lib/useAsk";

const QUESTION = "請求 R8-0123 に関係する文書・所管課・第三者・期限をたどって、次にやることを教えて";

export function TracePage() {
  const { state, run } = useAsk();
  const running = state.status === "running";
  const a = state.answer;
  const start = () =>
    run({ scenario: "trace-request", question: QUESTION, agent: "context", role: "foi-office" });

  const kinds = new Set(state.tools.filter((t) => t.name === "retrieve").flatMap((t) => t.args.split(" · ")));
  const hops = layout(state.nodes, state.edges).maxDepth;
  const metrics = a?.metrics ?? [
    { label: "対象文書", value: "—" },
    { label: "所管課", value: "—" },
    { label: "意見照会", value: "—" },
  ];

  return (
    <>
      <Card tone="info" className="space-y-2 bg-[#050d17] p-3.5">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-sky">NEW REQUEST · 09:12</span>
          <Pill>R8-0123</Pill>
        </div>
        <p>
          「令和7年度 庁舎清掃業務委託の<b className="font-semibold">契約関係書類一式</b>」の開示請求を受付
        </p>
        <Button primary className="w-full" onClick={start} disabled={running}>
          {running && <Spinner />}
          {state.status === "idle" ? "影響範囲をたどる" : running ? "たどっています…" : "もう一度たどる"}
        </Button>
      </Card>

      <div className="grid grid-cols-3 gap-2.5" data-testid="metrics">
        {metrics.map((m) => (
          <Card key={m.label} className="p-3.5">
            <Label>{m.label}</Label>
            <div className={cx("font-mono text-[28px] font-semibold tracking-[-0.04em]", m.tone && toneText[m.tone])}>
              {m.value}
            </div>
          </Card>
        ))}
      </div>

      <Card className="dotgrid min-h-[120px]">
        {state.nodes.length ? (
          <Graph
            nodes={state.nodes}
            edges={state.edges}
            caption={`${hops} hops${kinds.size ? ` · ${[...kinds].join(" · ")}` : ""} · 1 call`}
          />
        ) : (
          <p className="p-6 text-center text-[13px] text-dim">ボタンを押すと、AWS Context のグラフをたどる様子が表示されます</p>
        )}
      </Card>

      {state.status === "error" && state.error && <ErrorNote message={state.error} onRetry={start} />}

      {a?.items && (
        <Card className="rise">
          <div className="flex items-center justify-between p-3.5">
            <h2 className="text-[15px] font-semibold">次にやること</h2>
            <span className="text-[13px] text-mute">期限 01/14</span>
          </div>
          <ul data-testid="next-actions">
            {a.items.map((it) => (
              <li key={it.title} className="grid grid-cols-[1fr_auto] gap-x-2.5 gap-y-1 border-t border-line px-3.5 py-2.5 text-[13px]">
                <span>{it.title}</span>
                <Pill tone={it.tone}>{it.badge}</Pill>
                <span className="font-mono text-xs text-mute">{it.detail}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <ToolLog state={state} />
    </>
  );
}
