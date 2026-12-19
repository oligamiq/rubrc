import { beginGuestReport, endGuestReport, type GuestAlarm } from "../../guest_alarm.ts";

type MemoryImport = { [key: string]: WebAssembly.Memory };
type CallUnknownFn = (index: number, message: unknown) => unknown;

const MAX_MODULE_CHUNK_SIZE = 256 * 1024;
const MAX_ERROR_CHUNK_SIZE = 64 * 1024;

export const CHILD_PROCESS_STATE = {
  None: 0,
  Uploading: 1,
  Running: 2,
  Completed: 3,
} as const;

const VALID_CHILD_PROCESS_STATES = new Set<number>(
  Object.values(CHILD_PROCESS_STATE),
);

function toBytes(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }

  let values: unknown[];
  if (Array.isArray(value)) {
    if (Object.keys(value).length !== value.length) {
      throw new TypeError("child process bridge returned sparse bytes");
    }
    values = value;
  } else if (value && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.some(([key], index) => key !== String(index))) {
      throw new TypeError("child process bridge returned sparse bytes");
    }
    values = entries.map(([, byte]) => byte);
  } else {
    throw new TypeError("child process bridge returned invalid bytes");
  }

  if (
    values.some((byte) =>
      !Number.isInteger(byte) || (byte as number) < 0 || (byte as number) > 255
    )
  ) {
    throw new TypeError("child process bridge returned invalid bytes");
  }
  return new Uint8Array(values as number[]);
}

export function createChildProcessImports(
  memory: MemoryImport,
  callUnknownFn: CallUnknownFn,
  alarm?: GuestAlarm,
) {
  const toU32 = (value: unknown) => {
    if (
      !Number.isInteger(value) || (value as number) < 0 ||
      (value as number) > 0xffff_ffff
    ) {
      throw new RangeError(
        "child process bridge returned invalid scalar metadata",
      );
    }
    return value as number;
  };

  const requestId = (value: unknown) => {
    const id = toU32(value);
    if (id === 0) {
      throw new RangeError("child process request ID 0 is reserved");
    }
    return id;
  };

  const lifecycleState = (value: unknown) => {
    const state = toU32(value);
    if (!VALID_CHILD_PROCESS_STATES.has(state)) {
      throw new RangeError(
        "child process bridge returned invalid lifecycle state",
      );
    }
    return state;
  };

  const checkedRange = (pointer: number, length: number) => {
    const byteLength = memory.memory.buffer.byteLength;
    if (
      !Number.isInteger(pointer) || !Number.isInteger(length) || pointer < 0 ||
      length < 0 ||
      pointer > byteLength || length > byteLength - pointer
    ) {
      throw new RangeError("child process memory range is out of bounds");
    }
  };

  const copyInput = (pointer: number, length: number) => {
    checkedRange(pointer, length);
    return Array.from(new Uint8Array(memory.memory.buffer, pointer, length));
  };

  const writeMetadata = (pointers: number[], values: number[]) => {
    const view = new DataView(memory.memory.buffer);
    for (const pointer of pointers) {
      if (
        !Number.isInteger(pointer) || pointer < 0 ||
        pointer > view.byteLength - Uint32Array.BYTES_PER_ELEMENT
      ) {
        throw new RangeError(
          "child process metadata output pointer is out of bounds",
        );
      }
    }
    pointers.forEach((pointer, index) =>
      view.setUint32(pointer, values[index], true)
    );
  };

  const stateMetadata = (response: Record<string, unknown> | undefined) => {
    if (!response) {
      throw new TypeError("child process bridge returned no metadata");
    }
    return [
      lifecycleState(response.state),
      toU32(response.status),
      toU32(response.error_len),
    ];
  };

  const termination = (response: Record<string, unknown> | undefined) => {
    if (!response || typeof response.commit !== "boolean") {
      throw Error("missing child commit flag");
    }
    const reason = toU32(response.reason);
    if (reason > 4 || (response.commit && reason > 1)) {
      throw Error("invalid child termination");
    }
    return [reason, Number(response.commit)];
  };

  return {
    builtinExchange: (
      sessionId: number,
      runId: number,
      stageId: number,
      action: number,
      ptr: number,
      len: number,
    ) => {
      try {
        if (len > 8192 || action > 3) return -1;
        checkedRange(ptr >>> 0, 8192);
        const reply = callUnknownFn(0, {
          name: "childProcessBuiltin",
          args: {
            sessionId,
            runId,
            stageId,
            action,
            bytes: copyInput(ptr >>> 0, len),
          },
        }) as { kind: number; value: number; bytes?: number[] };
        const kind = toU32(reply.kind), value = toU32(reply.value);
        if (kind > 4 || value > 8192 || (kind === 0 && value !== 0)) return -1;
        if (kind === 2 || kind === 3) {
          if (reply.bytes?.length !== value) return -1;
          new Uint8Array(memory.memory.buffer, ptr >>> 0, value).set(
            toBytes(reply.bytes),
          );
        }
        return (kind << 16) | value;
      } catch {
        return -1;
      }
    },
    guestDrain: (tool: number, epoch: number, phase: number) => {
      if (alarm) beginGuestReport(alarm, tool, epoch, phase);
      let accepted = false;
      try {
        accepted = callUnknownFn(0, { name: "guestDrain", args: { tool, epoch, phase } }) === 1;
      } catch {
        // A transport error is not an acknowledgement.
      }
      if (alarm) accepted = endGuestReport(alarm, tool, phase, accepted);
      if (accepted) return 1;
      if (phase === 2) {
        // Finished may already have disarmed the host timer. Rust will retain
        // this invocation, but its Unsafe event looks stale behind that tombstone.
        // Report the failed synchronous handoff on this generation's trap path.
        try {
          callUnknownFn(0, { name: "guestTrap" });
        } catch {
          // Even if the farm is unreachable, Rust must not release the guards.
        }
      }
      return 0;
    },
    shellExecution: (session_id: number, run_id: number, active: number) => {
      callUnknownFn(0, {
        name: "childProcessExecution",
        args: { session_id, run_id, active },
      });
    },
    requestStart: (
      argvPointer: number,
      argvLength: number,
      envPointer: number,
      envLength: number,
      moduleLength: number,
      outRequestId: number,
      sessionId?: number,
      runId?: number,
    ) => {
      let startedRequestId: number | undefined;
      try {
        const argv = copyInput(argvPointer, argvLength);
        const env = copyInput(envPointer, envLength);
        const response = callUnknownFn(0, {
          name: "childProcessStart",
          args: {
            argv,
            env,
            module_len: toU32(moduleLength),
            ...(sessionId === undefined
              ? {}
              : { session_id: toU32(sessionId), run_id: toU32(runId) }),
          },
        }) as Record<string, unknown> | undefined;
        if (!response) return 1;
        startedRequestId = requestId(response.request_id);
        stateMetadata(response);
        writeMetadata([outRequestId], [startedRequestId]);
        return 0;
      } catch {
        if (startedRequestId !== undefined) {
          try {
            callUnknownFn(0, {
              name: "childProcessEnd",
              args: { request_id: startedRequestId },
            });
          } catch {
            // Cleanup is best-effort after the bridge has already failed.
          }
        }
        return 1;
      }
    },
    requestWrite: (
      id: number,
      pointer: number,
      length: number,
    ) => {
      try {
        const validId = requestId(id);
        if (
          !Number.isInteger(length) || length < 0 ||
          length > MAX_MODULE_CHUNK_SIZE
        ) return 1;
        const chunk = copyInput(pointer, length);
        const response = callUnknownFn(0, {
          name: "childProcessWrite",
          args: { request_id: validId, chunk },
        }) as Record<string, unknown> | undefined;
        if (!response || requestId(response.request_id) !== validId) return 1;
        const [state] = stateMetadata(response);
        return state === CHILD_PROCESS_STATE.Completed ? 2 : 0;
      } catch {
        return 1;
      }
    },
    requestRun: (
      id: number,
      outStatus: number,
      outErrorLength: number,
      outReason?: number,
      outCommit?: number,
    ) => {
      try {
        const validId = requestId(id);
        const response = callUnknownFn(0, {
          name: "childProcessRun",
          args: { request_id: validId },
        }) as Record<string, unknown> | undefined;
        const [, status, errorLength] = stateMetadata(response);
        if (outReason !== undefined && outCommit !== undefined) {
          writeMetadata([outStatus, outErrorLength, outReason, outCommit], [
            status,
            errorLength,
            ...termination(response),
          ]);
        } else {writeMetadata([outStatus, outErrorLength], [
            status,
            errorLength,
          ]);}
        return 0;
      } catch {
        return 1;
      }
    },
    requestReadError: (id: number, pointer: number, length: number) => {
      try {
        const validId = requestId(id);
        if (
          !Number.isInteger(length) || length < 0 ||
          length > MAX_ERROR_CHUNK_SIZE
        ) return 1;
        checkedRange(pointer, length);
        if (length === 0) return 0;
        const response = callUnknownFn(0, {
          name: "childProcessReadError",
          args: { request_id: validId, chunk_len: length },
        }) as { chunk?: unknown } | undefined;
        const chunk = toBytes(response?.chunk);
        if (chunk.length !== length) return 1;
        new Uint8Array(memory.memory.buffer, pointer, length).set(chunk);
        return 0;
      } catch {
        return 1;
      }
    },
    requestRecover: (
      outRequestId: number,
      outState: number,
      outStatus: number,
      outErrorLength: number,
      outReason?: number,
      outCommit?: number,
    ) => {
      try {
        const response = callUnknownFn(0, {
          name: "childProcessRecover",
          args: {},
        }) as Record<string, unknown> | undefined;
        if (!response) return 1;
        const recoveredId = toU32(response.request_id);
        const values = [recoveredId, ...stateMetadata(response)];
        const pointers = [outRequestId, outState, outStatus, outErrorLength];
        if (outReason !== undefined && outCommit !== undefined) {
          pointers.push(outReason, outCommit);
          values.push(...(recoveredId ? termination(response) : [0, 0]));
        }
        writeMetadata(pointers, values);
        return 0;
      } catch {
        return 1;
      }
    },
    requestEnd: (id: number) => {
      try {
        callUnknownFn(0, {
          name: "childProcessEnd",
          args: { request_id: requestId(id) },
        });
        return 0;
      } catch {
        return 1;
      }
    },
  };
}
