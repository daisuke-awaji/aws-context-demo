"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useMode, type Mode } from "@/lib/mode";
import { cx, ErrorNote } from "./ui";

const TABS = [
  { href: "/", label: "Compare" },
  { href: "/trace/", label: "Trace" },
  { href: "/access/", label: "Access" },
  { href: "/curate/", label: "Curate" },
];

const norm = (p: string) => (p.endsWith("/") ? p : `${p}/`);

function ModeToggle() {
  const { mode, setMode, status } = useMode();
  const opt = (m: Mode, label: string) => (
    <button
      role="radio"
      aria-checked={mode === m}
      onClick={() => mode !== m && setMode(m)}
      className={cx(
        "rounded-full px-2 py-px",
        mode === m ? "bg-[#1f1f1f] text-fg" : m === "live" ? "text-green/70 hover:text-green" : "text-dim hover:text-mute",
      )}
    >
      {label}
    </button>
  );
  return (
    <div
      role="radiogroup"
      aria-label="データの取得元"
      aria-busy={status === "starting"}
      className="flex rounded-full border border-line2 p-0.5 font-mono text-[10.5px]"
    >
      {opt("mock", "MOCK")}
      {opt("live", "LIVE")}
    </div>
  );
}

function ResetButton() {
  const { resetDemo, mode } = useMode();
  const [busy, setBusy] = useState(false);
  if (mode !== "mock") return null;
  return (
    <button
      aria-label="デモの状態をリセット"
      title="デモの状態をリセット"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await resetDemo();
        } finally {
          setBusy(false);
        }
      }}
      className="grid size-6 place-items-center rounded-full text-dim hover:text-fg disabled:opacity-50"
    >
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9M2.5 2.5v2.6h2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = norm(usePathname());
  const { mode, status, error, liveConfigured, setMode, epoch } = useMode();

  return (
    <>
      <header className="flex h-[52px] items-center gap-2.5 border-b border-line px-4">
        <svg viewBox="0 0 24 24" className="size-[18px]" aria-hidden>
          <path d="M12 2 22 20H2z" fill="#ededed" />
        </svg>
        <div className="flex items-center gap-2 text-[13px] text-mute">
          <span className="hidden min-[360px]:inline">demo-agency</span>
          <span className="hidden text-line2 min-[360px]:inline">/</span>
          <b className="font-medium text-fg">context-demo</b>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <ResetButton />
          <ModeToggle />
        </div>
      </header>
      <nav aria-label="デモ" className="flex gap-[18px] overflow-x-auto border-b border-line px-4 text-[13px] text-mute">
        {TABS.map((t) => {
          const on = pathname === t.href;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={cx("py-3 whitespace-nowrap hover:text-fg", on && "text-fg shadow-[inset_0_-2px_0_#ededed]")}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 pt-5 pb-10">
        {mode === "live" && !liveConfigured && (
          <ErrorNote
            message="LIVE の接続先が未設定です。第2段階で接続します。"
            onRetry={() => setMode("mock")}
            actionLabel="MOCK に戻す"
          />
        )}
        {status === "error" && error && <ErrorNote message={`開始できませんでした: ${error}`} />}
        <div key={`${mode}-${epoch}`} className="space-y-4">
          {children}
        </div>
      </main>
    </>
  );
}
