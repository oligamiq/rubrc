# 公開版のブラウザ実体確認

2026-12-03 JST、作業HEAD9b27567d。公開URL https://rubrc.pages.dev/ を変更せずChrome150.0.7871.24で開いた。`node scripts/ci/inspect_published_baseline.mjs docs/results/release-gates-20261203/public-discovery-installed` exit0。レスポンスURL/headers、HTML、スクリーンショット、API有無を保存。

最初はローカルChrome未導入で失敗（public-discovery/discovery.json）。`node node_modules/puppeteer/lib/puppeteer/node/cli.js browsers install chrome` exit0で固定ブラウザ導入後に別出力先で実行。bun/denoはPATHに見つからなかった。Node24.22.2とpuppeteerは利用可能。

## 観測

- crossOriginIsolated=true。MonacoエディタとCompile and Run/Select target/DownloadのUIがある。
- window.__rubrcLspTest=false、window.monaco=false。既存候補専用APIを使う測定器はそのまま公開版に適用できない。
- 配信エントリindex-CngPy3NA.jsを保存、SHA256=8f5abd14585292f82605c918f518d2cd06897827b6d23b1cd9b186452744bbde。これはエントリの識別であり全配信資産・ソースcommitの証明ではない。
- メタデータURLはindex.htmlへのフォールバック。GitHub Pages URLが返るAPIだけでは実際の公開Cloudflareデプロイの同一性を確定できない。
- discoveryの待機はエディタDOM確認のみ。補完/診断可能、Wasm初期化完了、Cargo動作、起動時間合格を一切主張しない。早期終了したため起動中の全要求も収集していない。

## 起動側の追加発見

現候補ではVITE_RUBRC_LSP_TEST=1がtest APIだけでなくinst.tsのhost-callごとのconsole.debug、util_cmd.tsのtrace pumpとmemory pollingも有効にする。公開版との公平比較にはテストAPIと高頻度診断traceを分離する必要がある。既存動作を変えない明示的trace opt-outを導入して検証する候補。公開版の測定はUI操作による共通ハーネスを優先し、隠れたテストAPIのある候補だけに有利な条件にしない。

次：公開版のUIで補完/診断/Cargoが実際に動くまで観測し必要資産を識別。並行作業の委譲は権限拒否のため行わず、親で継続。全背景ジョブ回収済み。
