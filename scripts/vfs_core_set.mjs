import { basename, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { createBrotliDecompress } from 'node:zlib';
import { pipeline } from 'node:stream/promises';

// Legacy, single-only instrumentation builds have no mode in their basename.
const variant = /^vfs\.core-(single|multi)-([a-f0-9]{64})\.wasm(?:\.br\.json)?$/;
export function checkCoreSet(paths) {
  const names = paths.map(file => basename(file));
  if (!names.some(name => /^vfs\.core-(single|multi)-/.test(name))) {
    if (paths.length !== 1) throw Error(`Expected exactly 1 legacy core, got ${paths.length}`);
    return;
  }
  const matches = names.map(name => variant.exec(name));
  if (paths.length !== 2 || matches.some(m => !m) || matches[0][1] === matches[1][1] ||
      matches[0][2] === matches[1][2] || dirname(paths[0]) !== dirname(paths[1])) {
    throw Error('Expected one single and one multi core with distinct SHA-256 identities');
  }
}

export async function verifyCoreBytes(manifest, parts) {
  const expected = variant.exec(manifest.originalFile)?.[2];
  if (!expected) return;
  const hash = createHash('sha256');
  let size = 0;
  async function* compressed() {
    for (const file of parts) yield* createReadStream(file);
  }
  await pipeline(compressed(), createBrotliDecompress(), async chunks => {
    for await (const chunk of chunks) {
      size += chunk.length;
      if (size > manifest.originalSize) throw Error('Core exceeds declared size');
      hash.update(chunk);
    }
  });
  if (hash.digest('hex') !== expected || size !== manifest.originalSize) {
    throw Error(`Decoded core differs from ${manifest.originalFile}`);
  }
}
