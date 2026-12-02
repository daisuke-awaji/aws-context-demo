"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/api/client";
import type { EvalResult, Proposal } from "@/api/schema";
import { AnswerCard } from "@/components/AnswerCard";
import { EvalBars } from "@/components/EvalBars";
import { Button, Card, cx, ErrorNote, Label, PageHead, Pill, Spinner } from "@/components/ui";
import { useAsk } from "@/lib/useAsk";

const FAQ_QUESTION = "請求してから決定が出るまで、何日かかりますか？";

const statusPill: Record<Proposal["status"], { label: string; tone?: "good" | "bad" }> = {
  pending: { label: "レビュー待ち" },
  approved: { label: "承認済み", tone: "good" },
  rejected: { label: "差し戻し", tone: "bad" },
};

type StepState = "done" | "now" | "todo" | "bad";

function Step({ state, title, sub, last, children }: { state: StepState; title: string; sub: string; last?: boolean; children?: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[20px_1fr] gap-2.5" data-state={state}>
      <div className="flex flex-col items-center">
        <i
          className={cx(
            "mt-1 size-2.5 rounded-full border-2",
            state === "done" && "border-green bg-green",
            state === "now" && "border-blue bg-black",
            state === "todo" && "border-line2 bg-black",
            state === "bad" && "border-red bg-red",
          )}
        />
        {!last && <s className="mt-1 w-px flex-1 bg-line" />}
      </div>
      <div className={cx("space-y-2", !last && "pb-3.5")}>
        <div>
          <p className={cx("text-[13px]", state === "todo" && "text-mute")}>{title}</p>
          <small className="font-mono text-[11px] text-dim">{sub}</small>
        </div>
        {children}
      </div>
    </li>
  );
}

export function CuratePage() {
  const [proposals, setProposals] = useState<Proposal[]>();
  const [mainId, setMainId] = useState<number>();
  const [loadError, setLoadError] = useState<string>();
  const [deciding, setDeciding] = useState<"approve" | "reject" | null>(null);
  const [decideError, setDecideError] = useState<string>();
  const [evalResult, setEvalResult] = useState<EvalResult>();
  const [evalError, setEvalError] = useState<string>();
  const faq = useAsk();

  const loadEval = useCallback(async () => {
    setEvalError(undefined);
    try {
      setEvalResult(await api.runEval());
    } catch (e) {
      setEvalError((e as Error).message);
    }
  }, []);

  const load = useCallback(async () => {
    setLoadError(undefined);
    try {
      const list = await api.proposals();
      setProposals(list);
      setMainId((list.find((p) => p.status === "pending") ?? list[0])?.id);
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch on mount
    void load();
    void loadEval();
  }, [load, loadEval]);

  const main = proposals?.find((p) => p.id === mainId);
  const others = proposals?.filter((p) => p.id !== mainId) ?? [];

  const decide = async (kind: "approve" | "reject") => {
    if (mainId === undefined) return;
    setDeciding(kind);
    setDecideError(undefined);
    try {
      const updated = await (kind === "approve" ? api.approve(mainId) : api.reject(mainId));
      setProposals((ps) => ps?.map((p) => (p.id === updated.id ? updated : p)));
      setEvalResult(undefined);
      void loadEval();
    } catch (e) {
      setDecideError((e as Error).message);
    } finally {
      setDeciding(null);
    }
  };

  const askFaq = () => faq.run({ scenario: "faq-decision-date", question: FAQ_QUESTION, agent: "faq", role: "foi-office" });

  const approved = main?.status === "approved";
  const faqGood = faq.state.answer?.verdict?.tone === "good";

  return (
    <>
      <PageHead
        title="一度直せば、全エージェントが正しくなる。"
        sub="担当者の指摘はレビューを経てグラフに反映され、別のエージェントの回答にも効きます。"
      />

      {loadError && <ErrorNote message={loadError} onRetry={load} />}
      {!proposals && !loadError && (
        <Card className="flex items-center gap-2 p-3.5 text-[13px] text-dim">
          <Spinner /> 提案を読み込み中…
        </Card>
      )}

      {main && (
        <Card testId="proposal">
          <div className="flex items-center justify-between gap-2 p-3.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="size-2 shrink-0 rounded-full bg-blue" />
              <h2 className="truncate text-[15px] font-semibold">Proposal #{main.id}</h2>
            </div>
            <Pill tone={statusPill[main.status].tone}>{statusPill[main.status].label}</Pill>
          </div>
          <p className="px-3.5 pb-2 text-[13px] text-mute">{main.title}</p>
          <div className="border-t border-line font-mono text-xs">
            {main.diff.map((d, i) => (
              <div
                key={i}
                className={cx(
                  "px-3.5 py-1 whitespace-pre-wrap",
                  d.op === "+" && "bg-[#0b1f1c] text-[#8ff0de]",
                  d.op === "-" && "bg-[#1f0f10] text-[#ff9ea1]",
                  d.op === " " && "text-dim",
                )}
              >
                {d.op === " " ? "  " : `${d.op} `}
                {d.text.trimStart()}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 border-t border-line px-2.5 py-2 text-xs text-mute">
            <span>起点</span>
            <span className="font-mono text-fg">{main.origin}</span>
            <span>· {main.author}</span>
          </div>
          {decideError && (
            <div className="px-3.5 pb-2">
              <ErrorNote message={decideError} />
            </div>
          )}
          {main.status === "pending" && (
            <div className="flex gap-2 p-3.5 pt-1.5">
              <Button className="flex-1" onClick={() => decide("reject")} disabled={deciding !== null}>
                {deciding === "reject" && <Spinner />}差し戻す
              </Button>
              <Button primary className="flex-1" onClick={() => decide("approve")} disabled={deciding !== null}>
                {deciding === "approve" && <Spinner />}承認して反映
              </Button>
            </div>
          )}
        </Card>
      )}

      {main && (
        <Card className="p-3.5">
          <ol>
            <Step state="done" title="集計エージェントが期限超過 6 件と回答" sub="10:02 · 補正中の 2 件を超過と誤判定" />
            <Step state="done" title="担当者がフィードバック" sub="10:05 · feedback.submit" />
            <Step
              state={main.status === "approved" ? "done" : main.status === "rejected" ? "bad" : "now"}
              title={main.status === "rejected" ? "キュレーターが差し戻し" : "キュレーターが承認"}
              sub="curation policy: foi-owner"
            />
            <Step
              last
              state={faqGood ? "done" : approved ? "now" : "todo"}
              title="窓口 FAQ エージェントも「決定はいつ出るか」に正しく回答"
              sub="別エージェント · プロンプト変更なし"
            >
              <Button className="w-full" onClick={askFaq} disabled={faq.state.status === "running"}>
                {faq.state.status === "running" && <Spinner />}FAQ エージェントに聞く
              </Button>
            </Step>
          </ol>
        </Card>
      )}

      {faq.state.status !== "idle" && (
        <AnswerCard title="FAQ agent · 窓口" state={faq.state} testId="faq" />
      )}

      <Card className="space-y-3 p-3.5">
        <div className="flex items-center justify-between">
          <Label>Eval accuracy</Label>
          <Pill>デモ用 20 問</Pill>
        </div>
        {evalResult ? (
          <EvalBars result={evalResult} />
        ) : evalError ? (
          <ErrorNote message={evalError} onRetry={loadEval} />
        ) : (
          <div className="flex items-center gap-2 text-[13px] text-dim">
            <Spinner /> 評価を実行中…
          </div>
        )}
      </Card>

      {others.length > 0 && (
        <Card>
          <div className="p-3.5">
            <Label>History</Label>
          </div>
          <ul>
            {others.map((p) => (
              <li key={p.id} className="flex items-center gap-2 border-t border-line px-3.5 py-2.5 text-[13px]">
                <span className="font-mono text-dim">#{p.id}</span>
                <span className="min-w-0 flex-1 truncate">{p.title}</span>
                <Pill tone={statusPill[p.status].tone}>{statusPill[p.status].label}</Pill>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
