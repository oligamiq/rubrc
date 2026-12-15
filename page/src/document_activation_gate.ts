// Candidate building block only: no production caller until document-sync
// ordering, latest snapshots and lifecycle cancellation are integrated/tested.
export class DocumentActivationGate {
  private state: "closed" | "open" | "disposed" = "closed";
  private readonly pending = new Set<{
    resolve(): void;
    reject(reason: unknown): void;
  }>();

  open(): void {
    if (this.state !== "closed") return;
    this.state = "open";
    for (const waiter of [...this.pending]) waiter.resolve();
  }

  dispose(): void {
    if (this.state === "disposed") return;
    this.state = "disposed";
    for (const waiter of [...this.pending]) {
      waiter.reject(new Error("Document activation disposed"));
    }
  }

  wait(signal: AbortSignal): Promise<void> {
    if (signal.aborted) return Promise.reject(signal.reason);
    if (this.state === "disposed") {
      return Promise.reject(new Error("Document activation disposed"));
    }
    if (this.state === "open") return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        this.pending.delete(waiter);
        signal.removeEventListener("abort", abort);
      };
      const waiter = {
        resolve: () => { cleanup(); resolve(); },
        reject: (reason: unknown) => { cleanup(); reject(reason); },
      };
      const abort = () => waiter.reject(signal.reason);
      this.pending.add(waiter);
      signal.addEventListener("abort", abort, { once: true });
    });
  }
}
