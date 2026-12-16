// Included only by the isolated ignored replay test, never production lowering.
fn write_batching_barrier_census(input: &[u8], path: &str) -> eyre::Result<()> {
    use crate::wasm_stream::passes::memory_lock_batching::{is_batchable_access,is_safe_bridge,MAX_BATCH_OPERATORS};
    use std::collections::BTreeMap;
    let mut barriers = BTreeMap::<String,u64>::new();
    let mut acquires = 0_u64;
    let mut accesses = 0_u64;
    let mut functions = Vec::new();
    for payload in wasmparser::Parser::new(0).parse_all(input) {
        if let wasmparser::Payload::CodeSectionEntry(body) = payload? {
            let mut held=false;let mut length=0;let mut local_access=0;let mut local_acquires=0;
            for op in body.get_operators_reader()? {
                let op=op?;let access=is_batchable_access(&op);
                if held && (length>=MAX_BATCH_OPERATORS || !(access||is_safe_bridge(&op))) {
                    let category=if length>=MAX_BATCH_OPERATORS {"budget64".to_string()} else {format!("{op:?}").split([' ', '{']).next().unwrap().to_string()};
                    *barriers.entry(category).or_default()+=1;held=false;length=0;
                }
                if held {length+=1;}
                if access {accesses+=1;local_access+=1;if !held {acquires+=1;local_acquires+=1;held=true;length=1;}}
            }
            functions.push(serde_json::json!({"definedOrdinal":functions.len(),"accesses":local_access,"acquires":local_acquires}));
        }
    }
    functions.sort_by_key(|v|std::cmp::Reverse(v["acquires"].as_u64().unwrap()));
    functions.truncate(40);
    let report=serde_json::json!({"scope":"read-only baseline classifier on post-combine input; static counts, not dynamic cost; verify counts against actual lowering","acquires":acquires,"accesses":accesses,"barriers":barriers,"topFunctions":functions});
    std::fs::write(path,serde_json::to_vec_pretty(&report)?)?;Ok(())
}
