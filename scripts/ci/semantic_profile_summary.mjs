import assert from 'node:assert/strict';

// CDP timeDeltas are sampling intervals, not hardware CPU counters. A blocking
// Wasm atomic.wait may retain its leaf frame, so these weights are not CPU time.
export function summarizeCpuSamples(profile, limit = 12) {
  assert.ok(Number.isSafeInteger(limit) && limit > 0);
  const nodes = new Map();
  for (const node of profile.nodes) {
    assert.ok(!nodes.has(node.id), 'duplicate profile node');
    nodes.set(node.id, node);
  }
  const samples = profile.samples ?? [], deltas = profile.timeDeltas ?? [];
  assert.equal(samples.length, deltas.length, 'sample interval count mismatch');
  const totals = new Map();
  let sampledMicroseconds = 0;
  for (let i = 0; i < samples.length; i++) {
    const node = nodes.get(samples[i]);
    assert.ok(node, 'unknown sampled node');
    const weight = deltas[i];
    assert.ok(Number.isFinite(weight) && weight >= 0, 'invalid sample weight');
    // Distinct modules/scripts may use identical Wasm indices or JS names.
    const frame = node.callFrame;
    const key = JSON.stringify([frame.scriptId, frame.url, frame.functionName, frame.lineNumber, frame.columnNumber]);
    let entry = totals.get(key);
    if (!entry) { entry = { ...frame, microseconds: 0, samples: 0, nodeIds: new Set() }; totals.set(key, entry); }
    entry.microseconds += weight;
    entry.samples++;
    entry.nodeIds.add(node.id);
    sampledMicroseconds += weight;
  }
  const frames = [...totals.values()].sort((a, b) => b.microseconds - a.microseconds).map(entry => ({
    ...entry, nodeIds: [...entry.nodeIds], sampleWeightFraction: sampledMicroseconds ? entry.microseconds / sampledMicroseconds : 0,
  }));
  return {
    samples: samples.length, sampledMicroseconds, distinctFrames: frames.length,
    topFrames: frames.slice(0, limit),
    otherMicroseconds: frames.slice(limit).reduce((sum, frame) => sum + frame.microseconds, 0),
    interpretation: 'self sample weights across equivalent frames, not CPU utilization, call counts, inclusive duration, or removable cost',
  };
}
