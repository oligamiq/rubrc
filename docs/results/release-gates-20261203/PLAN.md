# 公開条件達成に向けた調査開始

2026-12-03 JST。新目標：ページを開いて実際の補完・診断が使えるまで30秒以内、かつ公開版を基準に同条件のCargo比較。旧目標完了と混同しない。開始HEAD9b27567d、branch perf/memory-lock-batching。公開デプロイ・実験デフォルト変更はまだ行わない。無関係なdirty wasm/generated bindings/worker.tsを保存する。

## 現時点の観測

- READMEの公開デモは https://rubrc.pages.dev/ 。HTTP取得成功、cloudflare-index.html/response-headersに保存。
- GitHub Pages APIは https://oligamiq.github.io/rubrc/ を返すが、ビルドメタデータURLは404。最初のcurl -fはexit22で停止。その後HTML/headersとdeploy-runs.jsonを別途保存。GitHub Pagesを公開ベースラインと決めつけない。
- Cloudflareの /.rubrc-pages-build.json はJSONではなくindexへのHTMLフォールバック（cloudflare-build-response.txt）。ソースSHAはまだ確定していない。次は配信資産ハッシュ・デプロイ履歴または不変snapshotで公開版の実体を固定する。
- 直近候補CI46903989541 ONのreadyは約44–54秒、補完・診断まで約47–57秒。project activation progressだけで12.2–12.4秒。既存結果のON起動情報をprior-on-startup.jsonへ抽出。
- 保持consoleは上限2000件で切られており、完全な起動timelineではない。sysrootReadArchiveChunkの大量debug traceと、cache loaded/merged通知を確認。キャッシュ読み込みは成立しており、単にキャッシュなしと仮定しない。
- 既存frontend opt-in VITE_RUBRC_RA_SINGLE_PROJECT_INIT があり、prepare_frontend_pair.mjsに同じcore/cacheを再利用する手順がある。現候補で有効か・activation短縮効果を調べる。host traceの負荷も切り分ける。閾値やready判定を緩めて30秒に見せない。
- Standard subagent delegationはauthorization denied。別経路で迂回せず親で調査を継続する。

## 次の手順

1. Cloudflare公開資産を不変snapshotとして識別し、候補専用test APIに依存しない同条件測定方法を確定する。
2. 現候補の段階別時刻を完全に収集。sysroot展開、RA初期化/activation、Wasm転送/compile、診断traceを分離する。
3. 同じcoreでfrontend単一初期化と本番相当debug無効化を個別検証。必要な限定修正だけ追加し、キャッシュ再利用・Cargo・補完・診断を守る。
4. 起動30秒を実際のcold/reloadで測定し、固定公開版とのCargo初回/再実行/編集後比較を同じrunner/browser/viewport/network/cache条件で行う。成立しない比較や失敗を隠さない。

現在background実験なし。旧watch/ダウンロードは回収済み。新しい目標はactive。
