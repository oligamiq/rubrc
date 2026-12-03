# 現行候補の完了後に行う検証

2026-12-04 / Round153。現在のビルドは run `47177831619`、候補ソースは `571125a3b4e32d815b134424a4ac7435ac9b6386`。本書は実行手順であり、完了証明ではない。

## 実行中のビルドを保護する

- 管理された監視ジョブ: `bash-0519e71a75314f02`。同一wait呼び出しを反復しない。
- ビルドブランチ: `perf/impl-index-startup-candidate-20261204`。
- stdlib-cache-ci の concurrency は `stdlib-cache-${{ github.ref }}`、`cancel-in-progress: true`。同じブランチに別modeをdispatchするとビルドをキャンセルし得る。Cargo比較は**別ブランチ**で実行する。
- 最新比較ハーネスを使う。実行中候補のブランチやソースは変更しない。

## 各成果物の検証

1. seedは取得済み。`deterministic-seed-47177831619/independent-checkpoint-audit.json` と両パッチ監査がPASS。
2. lower完了時、`lock-build-batching-on-lower` と `checkpoint-batching-on-lower` を新規ディレクトリへ取得する。保存済みseed監査を前段として `audit_optimizer_checkpoint.mjs` を `lower 1` で実行する。fresh9番目のキーは `6517e9354241e544018bd0a6dfa9b855f42c142efff2ab5bac3eee595bab124f` と一致必須。失敗したら後段の性能評価は行わない。
3. component完了時も同様に取得し、lowerの検証済み監査を前段として `component 1` で実行。9個の復元＋新規1個が必要。
4. finish完了時は同runのcomponent/finishログとcache本体を取得する。`audit_finish_continuation.mjs` で10個の復元と次入力の一致を確認する。これはtrace監査なので、別途全出力の `verifyCacheEntry` と `validateCacheProof`、最適化設定監査を行う。
5. 各段階のanalyzer/WVL実差分は `audit_impl_index_patch.mjs` と `audit_wvl_order_patch.mjs` で前段とも照合する。

## 起動とCargo

- `lock-preview-batching-on` と `checkpoint-startup-measurements` を同runから取得する。測定したアーカイブと比較候補のSHA一致を必須にする。
- 最新の `audit_startup_gate.mjs` で再監査する（候補ビルド時のコードより後にoverlay必須チェックを追加したため）。cold/reload両方、標準補完と型エラー診断、overlay無し、実操作込み30000ms以下が必要。
- アーカイブ・全ファイル・実際に配送されるsplit Brotli core・metadata/producerの同一性確認を省略しない。
- 完全な実操作証跡があるが30秒超過の場合、Cargo比較は独立の結果として実行可能。ただし総目標を達成扱いしない。
- 最新ハーネスHEADを記録して専用の新規比較ブランチを作成し、`stdlib-cache-ci.yml` のmode `final-candidate-cargo` / preview_run `47177831619`をdispatchする。既存runがないことを確認し、曖昧なdispatch結果で再送しない。
- 公開版→候補→候補→公開版のABBAと、候補の初回・変更なし・編集・編集後変更なしの4実行を監査。従来結果を新候補へ転用しない。

## 現時点の制限

旧候補の起動42.81/41.60秒は未達。旧Cargoは初回40.2%短縮、変更なし13.3%悪化（2訪問/製品の記述的比較）。現行候補の性能測定は未完了。デプロイ・デフォルト変更・継続性検査の緩和は行わない。
