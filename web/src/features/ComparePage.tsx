"use client";

import { useState } from "react";
import { api } from "@/api/client";
import type { EvalResult } from "@/api/schema";
import { AnswerCard } from "@/components/AnswerCard";
import { EvalBars } from "@/components/EvalBars";
import { Button, Card, cx, ErrorNote, PageHead, Pill, QuestionBar, Spinner } from "@/components/ui";
import { useAsk } from "@/lib/useAsk";

const QUESTION = "昨年度、開示決定が期限を超えた件数は？";
type View = "baseline" | "both" | "context";

export function ComparePage() {
  const baseline = useAsk();
  const context = useAsk();
  const [view, setView] = useState<View>("both");
  const [evalState, setEvalState] = useState<{ running: boolean; result?: EvalResult; error?: string }>({
    running: false,
  });

  const running = baseline.state.status === "running" || context.state.status === "running";

  const runBoth = () => {
    const base = { scenario: "overdue-count", question: QUESTION, role: "foi-office" } as const;
    void baseline.run({ ...base, agent: "baseline" });
    void context.run({ ...base, agent: "context" });
  };

  const runEval = async () => {
    setEvalState((s) => ({ ...s, running: true, error: undefined }));
    try {
      setEvalState({ running: false, result: await api.runEval() });
    } catch (e) {
      setEvalState((s) => ({ ...s, running: false, error: (e as Error).message }));
    }
  };

  const seg = (v: View, label: string) => (
    <button
      aria-pressed={view === v}
      onClick={() => setView(v)}
      className={cx("flex-1 rounded-[5px] py-1.5 text-[13px]", view === v ? "bg-[#1f1f1f] text-fg" : "text-mute hover:text-fg")}
    >
      {label}
    </button>
  );

  return (
    <>
      <PageHead
        title="同じ質問、違う答え。"
        sub="DB スキーマだけを見るエージェントと、AWS Context で業務ルールを参照するエージェントを比較。"
      />
      <QuestionBar question={QUESTION} onRun={runBoth} running={running} />
      <div role="group" aria-label="表示" className="flex gap-[3px] rounded-lg border border-line2 p-[3px]">
        {seg("baseline", "Baseline")}
        {seg("both", "並べて表示")}
        {seg("context", "Context")}
      </div>
      <div className={cx("grid gap-4", view === "both" && "md:grid-cols-2")}>
        {view !== "context" && <AnswerCard title="Baseline · schema only" state={baseline.state} testId="baseline" />}
        {view !== "baseline" && <AnswerCard title="With AWS Context" state={context.state} testId="context" />}
      </div>
      <Card className="space-y-3 p-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold tracking-[-0.01em]">評価セット 20 問</h2>
          <Pill>デモ用</Pill>
        </div>
        {evalState.result ? (
          <EvalBars result={evalState.result} />
        ) : (
          <p className="text-[13px] text-dim">同じ 20 問を両方のエージェントに解かせ、正答率を比べます。</p>
        )}
        {evalState.error && <ErrorNote message={evalState.error} onRetry={runEval} />}
        <Button className="w-full" onClick={runEval} disabled={evalState.running}>
          {evalState.running && <Spinner />}
          {evalState.running ? "実行中…" : "20 問を一括実行"}
        </Button>
      </Card>
    </>
  );
}
