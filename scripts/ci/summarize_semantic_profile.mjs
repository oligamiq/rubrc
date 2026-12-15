import {readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {summarizeCpuSamples} from './semantic_profile_summary.mjs';
const dir = resolve(process.argv[2]);
const r = JSON.parse(await readFile(join(dir, 'result.json'), 'utf8'));
const output = {
  scope: 'CDP sampling attribution, not CPU utilization; blocking Wasm waits may retain sampled frames',
  elapsedMs: r.endState.ms - r.startState.ms, errors: r.errors, workers: [],
};
for (const target of r.targets) {
  const profile = JSON.parse(await readFile(join(dir, `worker-${target.id}.cpuprofile`), 'utf8'));
  output.workers.push({id: target.id, url: target.url, ...summarizeCpuSamples(profile)});
}
await writeFile(join(dir, 'summary-v2.json'), JSON.stringify(output, null, 2) + '\n');
console.log(JSON.stringify(output.workers.map(worker => ({id: worker.id, samples: worker.samples, top: worker.topFrames.slice(0, 3)})), null, 2));
