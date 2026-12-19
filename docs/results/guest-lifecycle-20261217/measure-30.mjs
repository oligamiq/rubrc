// Only for a complete single-layout series; never accepts a subset or retry.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {completeReport} from '../../../scripts/guest_lifecycle_bench.mjs';
import {replay} from './blocks-27.mjs';

export function classify({margin,marginCI:[lo,hi]}){
  assert.ok([margin,lo,hi].every(Number.isFinite) && lo<=hi);
  if(lo>0 && margin>0)return 'investigate';
  return hi<=0 && margin<=0?'pass':'inconclusive';
}
export function byOrder(rows,metric){
  assert.equal(rows.length,30);
  const deltas=rows.map((r,i)=>{
    assert.equal(r.phase,'measure');assert.equal(r.index,i);
    assert.equal(r.command,rows[0].command);assert.equal(r.stage,rows[0].stage);
    assert.deepEqual(r.order,i%2?['b','off']:['off','b']);
    const d=r.b[metric]-r.off[metric];assert.ok(Number.isFinite(d));return d;
  });
  const median=parity=>deltas.filter((_,i)=>i%2===parity).sort((a,b)=>a-b)[7];
  return {offFirst:median(0),bFirst:median(1),positive:deltas.filter(n=>n>0).length};
}
const fmt=n=>n.toFixed(2);
const ci=ns=>ns.map(fmt).join(' … ');
async function render([summary,...files]){
  const blocks=await Promise.all(files.map(async f=>(await readFile(f,'utf8')).trimEnd().split('\n').map(l=>JSON.parse(l))));
  const {time,...config}=blocks[0][0];
  const {mode}=config;
  const {rows,next,browser}=replay(blocks,config);
  assert.equal(next,160);
  const main=rows.filter(r=>r.phase==='measure');
  assert.equal(main.length,600);
  const results=completeReport(rows);
  assert.deepEqual({mode,results},JSON.parse(await readFile(summary,'utf8')));
  const sections=[];
  for(const metric of ['cargo','terminal','child']){
    const cells=Object.entries(results).filter(([,stats])=>metric in stats);
    assert.equal(cells.length,metric==='child'?4:20);
    const table=[],orders=[],counts={pass:0,inconclusive:0,investigate:0};
    for(const [key,stats] of cells){
      const s=stats[metric]; assert.equal(s.count,30);
      const group=main.filter(r=>`${r.command}:${r.stage}`===key);
      const {offFirst,bFirst,positive}=byOrder(group,metric);
      const verdicts=[];
      for(const name of ['median','p95']){
        const x=s[name],status=classify(x);
        verdicts.push(status);
        table.push(`| ${key} | ${name} | ${fmt(x.off)} → ${fmt(x.b)} | ${fmt(x.delta)} | ${ci(x.deltaCI)} | ${fmt(x.budget)} | ${ci(x.marginCI)} | ${status} |`);
      }
      const verdict=verdicts.includes('investigate')?'investigate':verdicts.includes('inconclusive')?'inconclusive':'pass';
      assert.equal(verdict,s.verdict);counts[verdict]++;
      orders.push(`| ${key} | ${fmt(s.pairedMedian)} | ${fmt(s.pairedIQR)} | ${fmt(offFirst)} | ${fmt(bFirst)} | ${positive} | ${verdict} |`);
    }
    sections.push(`## ${metric}\n\n${counts.pass} pass, ${counts.inconclusive} inconclusive, ${counts.investigate} investigate.\n\n| Command:stage | Quantile | off → B | Δ | Δ 95% CI | Budget | Excess 95% CI | Decision |\n|---|---|---:|---:|---:|---:|---:|---|\n${table.join('\n')}\n\n| Command:stage | Median paired Δ | Paired IQR | off first | B first | B slower / 30 | Combined |\n|---|---:|---:|---:|---:|---:|---|\n${orders.join('\n')}`);
  }
  console.log(`# ${mode}: 30 measured pairs per cell — ${browser}\n\nMilliseconds. Δ = B minus off, difference of arm quantiles. Excess = Δ minus the draw-specific budget. Whole-pair percentile bootstrap, 5,000 resamples, unrounded decisions. Paired IQR = Q75 − Q25 of matched differences. Order columns are medians of 15 paired differences each. Excludes all ten pilot pairs per command. Only foreground Cargo is the primary gate; terminal and generated child use the same thresholds for context.\n\n${sections.join('\n\n')}`);
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url)await render(process.argv.slice(2));
