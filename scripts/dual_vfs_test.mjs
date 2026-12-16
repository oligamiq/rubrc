import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rename, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

async function site() {
  const root = await mkdtemp(join(tmpdir(), 'rubrc-dual-'));
  await mkdir(join(root, 'v1'));
  await writeFile(join(root, 'v1', 'index.html'), 'v1');
  const files = {};
  for (const mode of ['single', 'multi']) {
    const bytes = Buffer.from(mode.repeat(100));
    const hash = createHash('sha256').update(bytes).digest('hex');
    files[mode] = join(root, `vfs.core-${mode}-${hash}.wasm`);
    await writeFile(files[mode], bytes);
  }
  const run = action => execFileSync(process.execPath, [`scripts/${action}-vfs-asset.mjs`, root], {
    env: {...process.env, VFS_PART_BYTES:'9', VFS_BROTLI_QUALITY:'1'}, stdio: 'pipe',
  });
  return {...files, prepare: () => run('prepare'), verify: () => run('verify')};
}

test('both named core variants survive split and verification; missing, mixed and orphan parts fail', async () => {
  const {single, multi, prepare, verify} = await site();
  prepare(); verify(); prepare();
  const manifest = `${multi}.br.json`;
  await rename(manifest, `${manifest}.missing`);
  assert.throws(verify);
  await rename(`${manifest}.missing`, manifest);
  const extra = `${single}.br.part-999`;
  await copyFile(`${single}.br.part-000`, extra);
  assert.throws(verify);
  await rename(extra, `${single}.ignored`);
  verify();
  const part = `${multi}.br.part-000`;
  const original = await readFile(part);
  original[0] ^= 0xff;
  await writeFile(part, original);
  assert.throws(verify);
});

test('a named single core alone is not a complete deployment', async () => {
  const {multi, prepare} = await site();
  await rename(multi, `${multi}.missing`);
  assert.throws(prepare);
});

test('paired publication copies exactly the cores selected at Vite configuration time', async () => {
  const { single, multi } = await site();
  const { publishCores } = await import('./finalize_vfs_asset.mjs');
  const dist = await mkdtemp(join(tmpdir(), 'rubrc-publish-'));
  const files = [single, multi].map(source => ({source, file:source.split('/').at(-1)}));
  assert.equal(typeof publishCores, 'function');
  await publishCores(files, dist);
  for (const {source,file} of files) assert.deepEqual(await readFile(join(dist,'assets',file)), await readFile(source));
  await writeFile(multi, 'different');
  await assert.rejects(publishCores(files, dist), /SHA-256/);
});
