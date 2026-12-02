import { z } from "zod";

const MockState = z.object({
  approved: z.array(z.number().int()),
  rejected: z.array(z.number().int()),
});
export type MockState = z.infer<typeof MockState>;

export type MockStore = {
  get(): MockState;
  set(next: MockState): void;
  reset(): void;
};

const KEY = "aws-context-demo:mock";
const initial = (): MockState => ({ approved: [41], rejected: [40] });

export function createStore(storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">): MockStore {
  let memory = initial();
  return {
    get() {
      if (!storage) return memory;
      const raw = storage.getItem(KEY);
      if (!raw) return initial();
      try {
        return MockState.parse(JSON.parse(raw));
      } catch {
        storage.removeItem(KEY);
        return initial();
      }
    },
    set(next) {
      if (storage) storage.setItem(KEY, JSON.stringify(next));
      else memory = next;
    },
    reset() {
      if (storage) storage.removeItem(KEY);
      else memory = initial();
    },
  };
}
