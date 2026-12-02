import type { EvalResult } from "@/api/schema";
import { cx } from "./ui";

const fill = ["bg-[#555]", "bg-[#2b5e55]", "bg-green"];

export function EvalBars({ result }: { result: EvalResult }) {
  return (
    <div className="space-y-3" data-testid="eval-bars">
      {result.scores.map((s, i) => (
        <div key={s.label} className="space-y-1.5">
          <div className="flex justify-between text-[13px]">
            <span className="font-mono text-mute">{s.label}</span>
            <span className={cx("font-mono", i === result.scores.length - 1 && s.value !== null && "text-green")}>
              {s.value === null ? "—" : `${s.value}%`}
            </span>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-[#161616]"
            role="meter"
            aria-label={s.label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={s.value ?? 0}
          >
            <i
              className={cx("block h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none", fill[i] ?? "bg-fg")}
              style={{ width: `${s.value ?? 0}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
