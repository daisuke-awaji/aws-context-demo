import type { SourceStatus, Tone } from "@/api/schema";

export const toneText: Record<Tone, string> = {
  good: "text-green",
  bad: "text-red",
  warn: "text-amber",
  info: "text-sky",
  neutral: "text-fg",
};

export const toneBorder: Record<Tone, string> = {
  good: "border-[#1d3b36]",
  bad: "border-[#4a1d1f]",
  warn: "border-[#3d2e10]",
  info: "border-[#10304f]",
  neutral: "border-line2",
};

export const statusTone: Record<SourceStatus, Tone> = {
  ok: "good",
  deny: "bad",
  masked: "warn",
  filtered: "neutral",
};
