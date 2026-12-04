import { DocumentActivationGate } from './document_activation_gate.ts';
function assert(value: unknown): asserts value { if (!value) throw Error('assertion failed'); }
async function rejects(p: Promise<void>, reason?: unknown) {
  try { await p; } catch (e) { if (reason !== undefined) assert(e === reason); return; }
  throw Error('expected rejection');
}
Deno.test('document gate waits, releases all and opens idempotently', async () => {
  const gate = new DocumentActivationGate(), signal = new AbortController().signal;
  let completed = 0;
  const promises = [gate.wait(signal), gate.wait(signal)].map(p => p.then(() => completed++));
  await Promise.resolve(); assert(completed === 0);
  gate.open(); gate.open(); await Promise.all(promises);
  assert(Number(completed) === 2); await gate.wait(signal);
});
Deno.test('aborted waiter is not released and does not cancel another', async () => {
  const gate = new DocumentActivationGate(), first = new AbortController(), second = new AbortController();
  const reason = new Error('abort'); const rejected = rejects(gate.wait(first.signal), reason);
  const waiting = gate.wait(second.signal); first.abort(reason); await rejected;
  gate.open(); await waiting; await rejects(gate.wait(first.signal), reason);
});
Deno.test('dispose rejects pending and future waits and cannot reopen', async () => {
  const gate = new DocumentActivationGate(), signal = new AbortController().signal;
  const pending = rejects(gate.wait(signal)); gate.dispose(); await pending;
  gate.open(); await rejects(gate.wait(signal)); gate.dispose();
});
Deno.test('disposing open gate rejects future operations', async () => {
  const gate = new DocumentActivationGate(), signal = new AbortController().signal;
  gate.open(); await gate.wait(signal); gate.dispose(); await rejects(gate.wait(signal));
});
