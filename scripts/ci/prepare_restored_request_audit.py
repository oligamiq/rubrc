"""Diagnostic-only: extend existing cache audit through LSP shutdown.
Apply only to a disposable pinned analyzer checkout. Never timing acceptance.
"""
from pathlib import Path
import argparse


def patch(root):
    semantic = root / 'crates/rust-analyzer/src/semantic_cache.rs'
    reload = root / 'crates/rust-analyzer/src/reload.rs'
    main = root / 'crates/rust-analyzer/src/main_loop.rs'
    originals = {p: p.read_text() for p in [semantic, reload, main]}
    texts = dict(originals)

    def replace(path, old, new):
        if texts[path].count(old) != 1:
            raise ValueError(f'expected unique anchor in {path}: {old[:90]}')
        texts[path] = texts[path].replace(old, new)

    replace(semantic, '#[derive(Debug)]\npub(crate) struct CacheAudit {',
            '#[derive(Debug, Clone)]\npub(crate) struct CacheAudit {\n    dropped: Arc<std::sync::atomic::AtomicUsize>,')
    replace(semantic, 'Self { events: Arc::default(), finished: Arc::default(), inputs: vec![] }',
            'Self { dropped: Arc::default(), events: Arc::default(), finished: Arc::default(), inputs: vec![] }')
    replace(semantic, '        let events = Arc::clone(&self.events);',
            '        let dropped = Arc::clone(&self.dropped);\n        let events = Arc::clone(&self.events);')
    replace(semantic, '                events.lock().unwrap().push(event);', '''                let mut events = events.lock().unwrap();
                if events.len() < 1_000_000 { events.push(event); }
                else { dropped.fetch_add(1, std::sync::atomic::Ordering::Relaxed); }
''')
    replace(semantic, '        let _ = self.finished.set(());', '''        // Diagnostic build only: continue recording after graph activation.
        // finish consumes a clone; the original remains in GlobalState.
''')
    replace(semantic, '    pub(crate) fn finish(self, db: &RootDatabase, progress: impl Fn(String)) -> String {', '''    pub(crate) fn report_request_executions(&self, db: &RootDatabase) {
        let _ = self.finished.set(());
        let events = std::mem::take(&mut *self.events.lock().unwrap());
        let mut counts = std::collections::BTreeMap::<String, usize>::new();
        for event in events {
            if let salsa::EventKind::WillExecute { database_key } = event.kind {
                let name = (db as &dyn salsa::Database)
                    .ingredient_debug_name(database_key.ingredient_index()).into_owned();
                *counts.entry(name).or_default() += 1;
            }
        }
        eprintln!("[restored-request-audit] {}", serde_json::json!({
            "scope": "post-graph WillExecute counts, not CPU or request-exclusive costs",
            "counts": counts,
            "dropped": self.dropped.load(std::sync::atomic::Ordering::Relaxed),
            "releaseAcceptance": false
        }));
    }

    pub(crate) fn finish(self, db: &RootDatabase, progress: impl Fn(String)) -> String {''')
    replace(reload, 'if let Some(audit) = self.cache_audit.take() {',
            'if let Some(audit) = self.cache_audit.clone() {')
    replace(main, '            s.shutdown_requested = true;', '''            if let Some(audit) = s.cache_audit.take() {
                audit.report_request_executions(s.analysis_host.raw_database());
            }
            s.shutdown_requested = true;''')
    # All anchors validated before writing any file.
    for path, text in texts.items():
        path.write_text(text)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    patch(parser.parse_args().root)
