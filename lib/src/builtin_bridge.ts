import type { ExecutionOwner } from "./execution_owner.ts";

// One message outstanding per stage. Only the guest Worker may block on the
// mailbox. The host and the existing shell threads never share guest memory.
export const CHUNK = 8192;
export type Exchange = {
  sessionId: number;
  runId: number;
  stageId: number;
  action: 0 | 1 | 2 | 3; // start, input (empty = EOF), drained, close
  bytes: number[];
};
export type Reply = {
  kind: 0 | 1 | 2 | 3 | 4; // resident, input wanted, stdout, stderr, done
  value: number;
  bytes?: number[];
};
const allowed = new Set([
  "cat",
  "grep",
  "head",
  "wc",
  "seq",
  "echo",
  "yes",
  "basename",
  "dirname",
]);
const done = (value: number): Reply => ({ kind: 4, value });

class Stage {
  key?: ReturnType<ExecutionOwner["current"]>;
  worker?: Worker;
  unregister?: () => void;
  waiting?: (event: Reply) => void;
  pending?: Reply;
  readonly mailbox = new SharedArrayBuffer(8 + CHUNK);
  readonly state = new Int32Array(this.mailbox, 0, 2);
  readonly data = new Uint8Array(this.mailbox, 8);
}

export class BuiltinBridge {
  #stages = new Map<number, Stage>();
  constructor(
    readonly owner: ExecutionOwner,
    readonly url: string | URL,
    readonly load: () => Promise<WebAssembly.Module>,
  ) {}
  get size() {
    return this.#stages.size;
  }

  async exchange(
    { sessionId, runId, stageId, action, bytes }: Exchange,
  ): Promise<Reply> {
    const key = this.owner.current(sessionId);
    if (!key || key.runId !== runId) return done(130);
    if (!Number.isInteger(stageId) || stageId <= 0 || stageId > 0xffff_ffff) {
      return done(126);
    }
    // Stage ids are global monotonic in vfs-shell, but still authenticate the
    // session and invocation for every continuation.
    const existing = this.#stages.get(stageId);
    const stage = existing ?? new Stage();
    const finish = (code: number) => {
      if (this.#stages.get(stageId) !== stage) return;
      this.#stages.delete(stageId);
      stage.unregister?.();
      stage.waiting?.(done(code));
      stage.waiting = undefined;
      stage.worker?.terminate();
    };
    if (!existing && action !== 0) return done(130);
    if (existing && (stage.key !== key || action === 0)) return done(126);
    if (action === 3) {
      finish(0);
      return done(0);
    }
    if (
      !Array.isArray(bytes) || bytes.length > CHUNK ||
      bytes.some((x) => !Number.isInteger(x) || x < 0 || x > 255) ||
      stage.waiting
    ) {
      finish(126);
      return done(126);
    }
    const { promise, resolve } = Promise.withResolvers<Reply>();
    stage.waiting = resolve;
    if (action === 0) {
      const argv = new TextDecoder().decode(Uint8Array.from(bytes)).split("\0");
      if (!allowed.has(argv[0])) return { kind: 0, value: 0 };
      stage.key = key;
      this.#stages.set(stageId, stage);
      stage.unregister = this.owner.register(key, () => finish(130));
      if (!this.#stages.has(stageId)) return promise;
      const launch = async () => {
        const module = await this.load();
        if (this.#stages.get(stageId) !== stage) return;
        const worker = stage.worker = new Worker(this.url, { type: "module" });
        worker.onerror = (e) => {
          e.preventDefault();
          console.error(e.message);
          finish(126);
        };
        worker.onmessageerror = () => finish(126);
        worker.onmessage = ({ data }: { data: Reply }) => {
          if (this.#stages.get(stageId) !== stage) return;
          const { kind, value } = data;
          if (kind === 4) {
            return finish(value === 0 ? 0 : value === 1 ? 1 : 126);
          }
          if (
            !stage.waiting || ![1, 2, 3].includes(kind) ||
            !Number.isInteger(value) || value < 1 || value > CHUNK
          ) return finish(126);
          stage.pending = { kind, value };
          stage.waiting(
            kind === 1 ? { kind, value } : {
              kind,
              value,
              bytes: Array.from(stage.data.subarray(0, value)),
            },
          );
          stage.waiting = undefined;
        };
        worker.postMessage({ module, argv, mailbox: stage.mailbox });
      };
      void launch().catch((error) => {
        if (this.#stages.get(stageId) === stage) {
          console.error(error);
          finish(126);
        }
      });
    } else {
      const prev = stage.pending;
      if (
        !prev ||
        (prev.kind === 1
          ? action !== 1 || bytes.length > prev.value
          : action !== 2 || bytes.length)
      ) {
        finish(126);
        return promise;
      }
      stage.pending = undefined;
      stage.data.set(bytes);
      Atomics.store(stage.state, 1, bytes.length);
      Atomics.store(stage.state, 0, 1);
      Atomics.notify(stage.state, 0);
    }
    return promise;
  }
}
