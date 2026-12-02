import type { AskState } from "@/lib/useAsk";
import { toneText } from "@/lib/tone";
import { Card, cx, ErrorNote, Label, SourceRow, Spinner } from "./ui";

export function ToolLog({ state, compact }: { state: AskState; compact?: boolean }) {
  if (!state.tools.length && state.status !== "running") return null;
  return (
    <div className={cx("font-mono text-xs", !compact && "rounded-[10px] border border-line")}>
      {state.tools.map((t, i) => (
        <div key={i} className={cx("rise flex gap-2.5 px-3.5 py-1.5", (i > 0 || compact) && "border-t border-line")}>
          <span className="text-mute">{t.name}</span>
          <span className="min-w-0 truncate">{t.args}</span>
          <span className="ml-auto shrink-0 text-dim">{t.ms}ms</span>
        </div>
      ))}
      {state.status === "running" && (
        <div className={cx("flex items-center gap-2 px-3.5 py-1.5 text-dim", (state.tools.length > 0 || compact) && "border-t border-line")}>
          <Spinner /> thinking…
        </div>
      )}
      {state.done && (
        <div className={cx("flex gap-2.5 px-3.5 py-1.5", "border-t border-line")}>
          <span className="text-mute">answer</span>
          <span className="text-green">sources attached</span>
          <span className="ml-auto text-dim">{(state.done.totalMs / 1000).toFixed(1)}s</span>
        </div>
      )}
    </div>
  );
}

export function AnswerCard({
  title,
  state,
  testId,
  emptyText = "質問を実行すると回答が表示されます",
}: {
  title: string;
  state: AskState;
  testId: string;
  emptyText?: string;
}) {
  const a = state.answer;
  return (
    <Card tone={a?.verdict?.tone === "good" ? "good" : undefined} className="flex flex-col">
      <div className="space-y-2 p-3.5" data-testid={testId} aria-live="polite" aria-busy={state.status === "running"}>
        <div className="flex items-center justify-between gap-2">
          <Label>{title}</Label>
          {a?.verdict && (
            <span className={cx("font-mono text-xs", toneText[a.verdict.tone])}>
              {a.verdict.tone === "good" ? "✓" : a.verdict.tone === "bad" ? "✕" : "!"} {a.verdict.label}
            </span>
          )}
        </div>
        {a ? (
          <div className="rise space-y-2">
            {a.value !== undefined && (
              <div className="font-mono text-[32px] font-semibold tracking-[-0.04em]" data-testid={`${testId}-value`}>
                {a.value}
                {a.unit && <small className="ml-1 font-sans text-sm tracking-normal text-mute">{a.unit}</small>}
              </div>
            )}
            {a.rules ? (
              <ul className="space-y-0.5 text-[12.5px] text-mute">
                {a.rules.map((r) => (
                  <li key={r} className="relative pl-3.5 before:absolute before:top-2 before:left-0.5 before:size-1 before:rounded-full before:bg-green">
                    {r}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-mute">{a.text}</p>
            )}
          </div>
        ) : state.status === "running" ? (
          <div className="flex items-center gap-2 py-3 text-[13px] text-dim">
            <Spinner /> 回答を作成中…
          </div>
        ) : state.status === "idle" ? (
          <p className="py-3 text-[13px] text-dim">{emptyText}</p>
        ) : null}
        {state.status === "error" && state.error && <ErrorNote message={state.error} />}
      </div>
      <div className="mt-auto">
        {state.sources.map((s, i) => (
          <SourceRow key={i} source={s} />
        ))}
        {state.tools.length > 0 && (
          <details className="border-t border-line text-xs">
            <summary className="cursor-pointer px-3.5 py-2 text-dim hover:text-mute">
              ツール呼び出し {state.tools.length} 件
            </summary>
            <ToolLog state={state} compact />
          </details>
        )}
      </div>
    </Card>
  );
}
