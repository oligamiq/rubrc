// Defer only middleware providers; direct readiness request bypasses middleware.
// This is a bundle-only diagnostic, never a production/default change.
import assert from 'node:assert/strict';
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
const [source,output]=process.argv.slice(2),src=resolve(source),out=resolve(output);
assert.notEqual(src,out);await mkdir(out);await cp(src,out,{recursive:true});
const file='assets/index-B6KbuuWM.js',path=join(out,file),before=await readFile(path,'utf8');
const needle='semanticWarming:()=>{c.open(),i()},reportProjectProgress:a}),o.throwIfAborted(),r.throwIfAborted(),vG(u,e.getVersionId())';
const replacement='semanticWarming:()=>{i()},reportProjectProgress:a}),o.throwIfAborted(),r.throwIfAborted(),c.open(),vG(u,e.getVersionId())';
assert.equal(before.split(needle).length,2);
const after=before.replace(needle,replacement);await writeFile(path,after);
const sha=x=>createHash('sha256').update(x).digest('hex');
await writeFile(join(out,'__provider_gate_diagnostic.json'),JSON.stringify({source:src,file,beforeSha256:sha(before),afterSha256:sha(after),needle,replacement,scope:'ordinary codeAction/inlayHint middleware released after direct readiness proof; same diagnostics, graph and reopen; no release identity'},null,2)+'\n');
