"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/api/client";
import type {
  AnswerEvent,
  AskRequest,
  DoneEvent,
  GraphEdge,
  GraphNode,
  SourceEvent,
  ToolCallEvent,
} from "@/api/schema";

export type AskState = {
  status: "idle" | "running" | "done" | "error";
  tools: ToolCallEvent[];
  sources: SourceEvent[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  answer?: AnswerEvent;
  done?: DoneEvent;
  error?: string;
};

const idle: AskState = { status: "idle", tools: [], sources: [], nodes: [], edges: [] };

export function useAsk() {
  const [state, setState] = useState<AskState>(idle);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => () => ctrl.current?.abort(), []);

  const run = useCallback(async (req: AskRequest) => {
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setState({ ...idle, status: "running" });
    try {
      for await (const e of api.ask(req, c.signal)) {
        if (c.signal.aborted) return;
        setState((s) => {
          switch (e.type) {
            case "tool_call":
              return { ...s, tools: [...s.tools, e] };
            case "source":
              return { ...s, sources: [...s.sources, e] };
            case "graph": {
              const known = new Set(s.nodes.map((n) => n.id));
              return {
                ...s,
                nodes: [...s.nodes, ...e.nodes.filter((n) => !known.has(n.id))],
                edges: [...s.edges, ...e.edges],
              };
            }
            case "answer":
              return { ...s, answer: e };
            case "done":
              return { ...s, done: e, status: "done" };
            case "error":
              return { ...s, status: "error", error: e.message };
          }
        });
      }
      setState((s) =>
        s.status === "running" ? { ...s, status: "error", error: "応答が途中で終わりました" } : s,
      );
    } catch (e) {
      if (c.signal.aborted) return;
      setState((s) => ({ ...s, status: "error", error: (e as Error).message }));
    }
  }, []);

  const reset = useCallback(() => {
    ctrl.current?.abort();
    setState(idle);
  }, []);

  return { state, run, reset };
}
