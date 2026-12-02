import { setupWorker } from "msw/browser";
import { createHandlers } from "./handlers";
import { createStore } from "./store";

function speedFromUrl(): number {
  const raw = new URLSearchParams(window.location.search).get("speed");
  const v = raw === null ? NaN : Number(raw);
  return Number.isFinite(v) && v >= 0 ? v : 1;
}

export async function startMockWorker() {
  const worker = setupWorker(
    ...createHandlers({ store: createStore(window.sessionStorage), speed: speedFromUrl() }),
  );
  await worker.start({ onUnhandledFrame: "bypass", quiet: true });
  return worker;
}
