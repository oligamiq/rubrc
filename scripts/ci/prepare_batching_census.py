"""Add read-only census to the already isolated manual replay helper."""
from pathlib import Path
import sys
root=Path(sys.argv[1])
p=root/'wasi_virt_layer-cli/src/wasm_stream/passes/post_combine.rs'
s=p.read_text()
needle='    /// Manual single-pass replay of a verified merged CI module; never runs by default.'
assert s.count(needle)==1
census=Path('scripts/ci/batching_barrier_census.rs').read_text()
s=s.replace(needle,'\n'.join('    '+line for line in census.splitlines())+'\n\n'+needle)
old='        pipeline.add_pass(Box::new(PostCombineStreamPass::new("vfs".into(), names.clone(), counts, true)));'
assert s.count(old)==1
s=s.replace(old,'''        let mut post = PostCombineStreamPass::new("vfs".into(), names.clone(), counts, true);
        let input = post.run(&input)?;
        if let Ok(path) = std::env::var("WVL_BATCH_CENSUS") { write_batching_barrier_census(&input, &path)?; }''')
p.write_text(s)
