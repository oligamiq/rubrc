# Historical experiments

These are the standalone probes, fixtures and review artifacts formerly at the repository root. They are not part of the production build or a supported test suite. Run individual probes from the repository root if needed; some rely on old bindings, local paths or obsolete dependencies. Do not execute this directory as a batch. In particular, `history/patch_root.sh` is archival, not a setup command.

- `vfs/`, `lsp/`: early WASI, worker and language server experiments.
- `tar/`: archive parsing and validation probes.
- `workers/`, `promises/`, `snippets/`: small runtime reproductions.
- `history/`: old diffs, comparison inputs, one-off log analysis and patch scripts.

The active rustc debug fixture lives separately at [test_debug.rs](../../scripts/fixtures/test_debug.rs).
