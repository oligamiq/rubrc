export interface ExecutionKey {
  readonly generation: string;
  readonly sessionId: number;
  readonly runId: number;
}

interface Run {
  key: ExecutionKey;
  cancelled: boolean;
  stops: Set<() => void>;
}

/** One foreground invocation per terminal. Only disposable child and builtin
 * stages register stop callbacks; the compiler and shell are never members. */
export class ExecutionOwner {
  #runs = new Map<number, Run>();
  constructor(readonly generation: string) {}

  begin(sessionId: number, runId: number): ExecutionKey {
    if (
      !Number.isInteger(sessionId) || sessionId < 0 ||
      sessionId > 0xffff_ffff ||
      !Number.isInteger(runId) || runId < 1 || runId > 0xffff_ffff ||
      this.#runs.has(sessionId)
    ) {
      throw new Error("invalid or overlapping shell run");
    }
    const key = Object.freeze({
      generation: this.generation,
      sessionId,
      runId,
    });
    this.#runs.set(sessionId, { key, cancelled: false, stops: new Set() });
    return key;
  }

  current(sessionId: number): ExecutionKey | undefined {
    return this.#runs.get(sessionId)?.key;
  }

  #match(key: ExecutionKey) {
    const run = this.#runs.get(key.sessionId);
    return run && key.generation === this.generation &&
        run.key.runId === key.runId
      ? run
      : undefined;
  }

  register(key: ExecutionKey, stop: () => void): () => void {
    const run = this.#match(key);
    if (!run) throw new Error("stale shell execution");
    if (run.cancelled) stop();
    else run.stops.add(stop);
    return () => run.stops.delete(stop);
  }

  cancel(key: ExecutionKey): boolean {
    const run = this.#match(key);
    if (!run || run.cancelled) return false;
    // Latch Ctrl+C even between begin and registration (e.g. while Cargo
    // is preparing the executable). No compiler callback is ever registered.
    // The return value reports only stops claimed now, not a completed exit.
    run.cancelled = true;
    const stops = [...run.stops];
    run.stops.clear();
    for (const stop of stops) {
      try {
        stop();
      } catch (error) {
        console.error("shell stage cleanup failed", error);
      }
    }
    return stops.length > 0;
  }

  end(key: ExecutionKey) {
    if (!this.#match(key)) return;
    this.cancel(key);
    this.#runs.delete(key.sessionId);
  }

  dispose() {
    for (const { key } of this.#runs.values()) this.end(key);
  }
}
