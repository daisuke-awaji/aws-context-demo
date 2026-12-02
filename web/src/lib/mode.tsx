"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError, api, configureApi } from "@/api/client";

export type Mode = "mock" | "live";
type Status = "starting" | "ready" | "error";

type ModeContext = {
  mode: Mode;
  status: Status;
  error?: string;
  liveConfigured: boolean;
  setMode: (m: Mode) => void;
  resetDemo: () => Promise<void>;
  epoch: number;
};

const Ctx = createContext<ModeContext | null>(null);

const LIVE_URL = process.env.NEXT_PUBLIC_LIVE_API_URL ?? "";
const STORAGE_KEY = "aws-context-demo:mode";

function createGate() {
  let open: () => void = () => {};
  let promise = new Promise<void>((r) => (open = r));
  let closed = true;
  return {
    wait: () => promise,
    close() {
      if (closed) return;
      closed = true;
      promise = new Promise<void>((r) => (open = r));
    },
    open() {
      closed = false;
      open();
    },
  };
}

// API calls wait here until the current mode (MOCK worker or LIVE endpoint) is configured.
const gate = createGate();
let modeCheck: () => void = () => {};
configureApi({
  ready: async () => {
    await gate.wait();
    modeCheck();
  },
});

type Worker = Awaited<ReturnType<typeof import("@/mocks/browser").startMockWorker>>;
let worker: Promise<Worker> | null = null;

function startWorker() {
  worker ??= import("@/mocks/browser").then((m) => m.startMockWorker());
  worker.catch(() => (worker = null));
  return worker;
}

function initialMode(): Mode {
  const q = new URLSearchParams(window.location.search).get("mode");
  if (q === "mock" || q === "live") return q;
  return window.localStorage.getItem(STORAGE_KEY) === "live" ? "live" : "mock";
}

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<Mode | null>(null);
  const [status, setStatus] = useState<Status>("starting");
  const [error, setError] = useState<string>();
  const [epoch, setEpoch] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only state is read after hydration
    setModeState(initialMode());
  }, []);

  useEffect(() => {
    if (!mode) return;
    let cancelled = false;
    gate.close();

    (async () => {
      setStatus("starting");
      setError(undefined);
      try {
        if (mode === "mock") {
          await startWorker();
          if (cancelled) return;
          configureApi({ baseUrl: "" });
          modeCheck = () => {};
        } else {
          if (worker) (await worker).stop();
          worker = null;
          if (cancelled) return;
          configureApi({ baseUrl: LIVE_URL });
          modeCheck = () => {
            if (!LIVE_URL) throw new ApiError("LIVE の接続先（NEXT_PUBLIC_LIVE_API_URL）が未設定です");
          };
        }
        setStatus("ready");
        gate.open();
      } catch (e) {
        if (cancelled) return;
        const message = (e as Error).message;
        modeCheck = () => {
          throw new ApiError(`開始できませんでした: ${message}`);
        };
        setStatus("error");
        setError(message);
        gate.open();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode]);

  const setMode = useCallback((m: Mode) => {
    gate.close();
    window.localStorage.setItem(STORAGE_KEY, m);
    const url = new URL(window.location.href);
    url.searchParams.delete("mode");
    window.history.replaceState(null, "", url);
    setModeState(m);
    setEpoch((e) => e + 1);
  }, []);

  const resetDemo = useCallback(async () => {
    await api.reset();
    setEpoch((e) => e + 1);
  }, []);

  const value = useMemo<ModeContext>(
    () => ({
      mode: mode ?? "mock",
      status,
      error,
      liveConfigured: LIVE_URL !== "",
      setMode,
      resetDemo,
      epoch,
    }),
    [mode, status, error, setMode, resetDemo, epoch],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMode() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useMode must be used within ModeProvider");
  return v;
}
