// Every timer of the app goes through here. The bar logs an error for clearing a timeout that already fired, so a
// timer forgets itself as it fires and only ever clears one still pending.

export interface Later {
  /** Runs `run` in `ms`, in place of whatever this timer was waiting to run. */
  set(ms: number, run: () => void): void;
  clear(): void;
  /** True while it waits to run. */
  readonly pending: boolean;
}

export function later(): Later {
  let id: ReturnType<typeof setTimeout> | undefined;
  const clear = (): void => {
    if (id !== undefined) clearTimeout(id);
    id = undefined;
  };
  return {
    set(ms: number, run: () => void): void {
      clear();
      id = setTimeout(() => {
        id = undefined;
        run();
      }, ms);
    },
    clear,
    get pending(): boolean {
      return id !== undefined;
    },
  };
}

export interface Every {
  /** Runs `run` every `ms` from now on, in place of whatever this timer was repeating. */
  start(ms: number, run: () => void): void;
  clear(): void;
}

/** A repeating timer made of one-shot ones: each run books the next first, so `run` may clear it. */
export function every(): Every {
  const next = later();
  return {
    start(ms: number, run: () => void): void {
      const tick = (): void => {
        next.set(ms, tick);
        run();
      };
      next.set(ms, tick);
    },
    clear: next.clear,
  };
}
