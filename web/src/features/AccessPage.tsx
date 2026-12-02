"use client";

import { useState } from "react";
import { api } from "@/api/client";
import type { Audit, Role } from "@/api/schema";
import { ToolLog } from "@/components/AnswerCard";
import { Button, Card, cx, ErrorNote, Label, PageHead, QuestionBar, SourceRow, Spinner } from "@/components/ui";
import { useAsk } from "@/lib/useAsk";

const QUESTION = "R8-0123 の対象文書と不開示候補は？";
const ROLES: { id: Role; label: string }[] = [
  { id: "foi-office", label: "情報公開室" },
  { id: "accounting", label: "会計課" },
  { id: "contractor", label: "委託先" },
];

export function AccessPage() {
  const [role, setRole] = useState<Role>("contractor");
  const { state, run, reset } = useAsk();
  const [audit, setAudit] = useState<{ loading: boolean; data?: Audit; error?: string }>({ loading: false });
  const a = state.answer;

  const ask = (r: Role) => {
    setAudit({ loading: false });
    void run({ scenario: "access-docs", question: QUESTION, agent: "context", role: r });
  };

  const pick = (r: Role) => {
    setRole(r);
    if (state.status === "idle") return reset();
    ask(r);
  };

  const loadAudit = async () => {
    if (!state.done) return;
    setAudit({ loading: true });
    try {
      setAudit({ loading: false, data: await api.audit(state.done.requestId) });
    } catch (e) {
      setAudit({ loading: false, error: (e as Error).message });
    }
  };

  return (
    <>
      <PageHead title="見える範囲は、人で決まる。" sub="同じエージェントに同じ質問。回答はログインした人の権限に従います。" />

      <div role="radiogroup" aria-label="ログインするユーザー" className="grid grid-cols-3 gap-2">
        {ROLES.map((r) => (
          <button
            key={r.id}
            role="radio"
            aria-checked={role === r.id}
            onClick={() => pick(r.id)}
            className={cx(
              "rounded-lg border p-2.5 text-left text-[13px]",
              role === r.id ? "border-fg bg-[#111]" : "border-line hover:border-line2",
            )}
          >
            {r.label}
            <small className="block font-mono text-[11px] text-dim">{r.id}</small>
          </button>
        ))}
      </div>

      <QuestionBar question={QUESTION} onRun={() => ask(role)} running={state.status === "running"} />

      {state.status === "error" && state.error && <ErrorNote message={state.error} onRetry={() => ask(role)} />}

      {a?.table ? (
        <Card className="rise overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]" data-testid="access-table">
              <thead>
                <tr>
                  {a.table.columns.map((c, i) => (
                    <th
                      key={c}
                      className={cx("border-b border-line px-3.5 py-2 font-mono text-[11px] font-normal text-dim", i === 2 ? "text-right" : "text-left")}
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {a.table.rows.map((row, ri) => (
                  <tr key={ri}>
                    {row.map((cell, ci) => (
                      <td key={ci} className={cx("border-b border-line px-3.5 py-2.5", ci === 2 && "text-right")}>
                        {typeof cell === "string" ? (
                          cell
                        ) : (
                          <span className="redact inline-block h-3 w-16 rounded-[3px] align-middle" aria-label="非表示" role="img" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="p-3.5 text-[13px] text-mute">{a.text}</p>
          {state.sources.map((s, i) => (
            <SourceRow key={i} source={s} />
          ))}
        </Card>
      ) : (
        state.status !== "error" && <ToolLog state={state} />
      )}

      {state.done && (
        <Card className="rise space-y-2 p-3.5">
          <Label>Audit</Label>
          <p className="font-mono text-xs text-mute">
            <b className="font-medium text-fg">{state.done.requestId}</b> · user={audit.data?.user ?? `${role}/…`}
            {audit.data && ` · ${audit.data.summary}`}
          </p>
          {audit.data && (
            <ol className="space-y-1 border-t border-line pt-2 font-mono text-xs" data-testid="audit-steps">
              {audit.data.steps.map((s, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="text-dim">{String(i + 1).padStart(2, "0")}</span>
                  <span className={cx(s.name.includes("deny") ? "text-red" : s.name.includes("filtered") ? "text-amber" : "text-mute")}>
                    {s.name}
                  </span>
                  <span className="min-w-0 truncate">{s.detail}</span>
                </li>
              ))}
            </ol>
          )}
          {audit.error && <ErrorNote message={audit.error} onRetry={loadAudit} />}
          {!audit.data && (
            <Button className="w-full" onClick={loadAudit} disabled={audit.loading}>
              {audit.loading && <Spinner />}回答の経路を再現
            </Button>
          )}
        </Card>
      )}
    </>
  );
}
