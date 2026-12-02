import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { SourceEvent, Tone } from "@/api/schema";
import { statusTone, toneBorder, toneText } from "@/lib/tone";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

export function Card({
  children,
  tone,
  className,
  testId,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  testId?: string;
}) {
  return (
    <section
      data-testid={testId}
      className={cx("rounded-[10px] border bg-card", tone ? toneBorder[tone] : "border-line", className)}>
      {children}
    </section>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <span className="font-mono text-[11px] tracking-[.06em] text-dim uppercase">{children}</span>;
}

export function Pill({ children, tone }: { children: ReactNode; tone?: Tone }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs whitespace-nowrap",
        tone ? cx(toneBorder[tone], toneText[tone]) : "border-line2 text-mute",
      )}
    >
      {children}
    </span>
  );
}

const dotColor: Record<SourceEvent["kind"], string> = {
  glossary: "bg-green",
  table: "bg-blue",
  document: "bg-violet",
  sql: "bg-dim",
  policy: "bg-amber",
  proposal: "bg-sky",
};

export function SourceRow({ source }: { source: SourceEvent }) {
  return (
    <div className="rise flex items-center gap-2 border-t border-line px-2.5 py-2 text-xs text-mute">
      <span className={cx("size-2 shrink-0 rounded-full", dotColor[source.kind])} />
      <span className="shrink-0 whitespace-nowrap">{source.name}</span>
      <span className="min-w-0 truncate font-mono text-fg">{source.ref}</span>
      {source.note && (
        <span className="ml-auto">
          <Pill tone={source.status === "ok" ? undefined : statusTone[source.status]}>{source.note}</Pill>
        </span>
      )}
    </div>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean };

export function Button({ primary, className, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={cx(
        "inline-flex h-9 items-center justify-center gap-2 rounded-md border px-3.5 text-sm font-medium transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky disabled:cursor-not-allowed disabled:opacity-50",
        primary ? "border-fg bg-fg text-black hover:bg-white" : "border-line2 bg-bg2 text-fg hover:bg-[#161616]",
        className,
      )}
    />
  );
}

export function Spinner() {
  return (
    <span
      aria-hidden
      className="inline-block size-3 animate-spin rounded-full border-2 border-line2 border-t-fg motion-reduce:animate-none"
    />
  );
}

export function ErrorNote({
  message,
  onRetry,
  actionLabel = "再実行",
}: {
  message: string;
  onRetry?: () => void;
  actionLabel?: string;
}) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-lg border border-[#4a1d1f] bg-[#140808] px-3 py-2.5 text-[13px]">
      <span className="text-red">{message}</span>
      {onRetry && (
        <button onClick={onRetry} className="ml-auto text-mute underline underline-offset-2 hover:text-fg">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function PageHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-[-0.03em]">{title}</h1>
      <p className="text-[13px] text-mute">{sub}</p>
    </div>
  );
}

export function QuestionBar({
  question,
  onRun,
  running,
  label = "実行",
}: {
  question: string;
  onRun: () => void;
  running: boolean;
  label?: string;
}) {
  return (
    <form
      className="flex h-11 items-center gap-2 rounded-lg border border-line2 bg-bg2 pr-1.5 pl-3"
      onSubmit={(e) => {
        e.preventDefault();
        onRun();
      }}
    >
      <span className="text-dim">›</span>
      <span className="min-w-0 flex-1 truncate" data-testid="question">
        {question}
      </span>
      <Button type="submit" primary disabled={running} className="h-8 px-3 text-[13px]">
        {running ? <Spinner /> : null}
        {label}
      </Button>
    </form>
  );
}

export { cx };
