# 公開版を基準にした同条件Cargo比較（開発最適化候補）

測定: 2026-12-03 JST。集計: scripts/ci/summarize_published_cargo_pair.mjs docs/results/release-gates-20261203/published-candidate-abba-dev（exit0）。候補 source5d5bbcdf14685f34994b634686f34c4635a94750/CI46938130534、測定コード2178ba22。最終リリース受入れではない。

## 同一性についての訂正（round30）

round28の進捗説明で、以前のdev比較とソースビルド候補の間に未解決の同一性の差があると説明したが、これは誤り。元のpair.arms.candidate、4回正しさ測定のroot、231ファイルを照合したCIアーカイブのrootはすべてsource-candidate-46938130534で一致した（comparison-identity-correction.json）。本報告は最初から、起動45.5/45.3秒を測ったソースビルド候補の比較である。quiet準備条件で実行中の新測定は追加検証であり、この候補の初比較ではない。

既存4回測定も有限の時刻・DOM記録順序を追加監査してPASS（candidate-common-ui-clear/reaudit-clock-validation.json）。将来のO3成果物には転用しない。

## 条件と同一性

- 公開中 https://rubrc.pages.dev/ の実配信83資産を無変更で保存。同じ静的サーバー実装から公開版・候補をローカル配信。公開entry SHA8f5abd14585292f82605c918f518d2cd06897827b6d23b1cd9b186452744bbde、復号core17e8b0d6e94d414d77cb713f8e6a788279961a3cc05f1b67b33ebd628adc3c62。公開ソースcommitは不明。
- Intel i3-9100/4CPU、約16GB RAM、Chrome150.0.7871.24、1280×900、HCヒント4、新規ブラウザ各訪問、公開→候補→候補→公開の直列ABBA。ネットワーク/ターゲット準備は計測外。
- 同じ算術/assert/出力Rustソース（訪問識別nonceのみ異なる）、wasm32-wasip1、初回と無変更再実行。公共UIだけを使用し、私的API/VFSフックは使わない。
- 貼り付け後の全文コピー照合、clear+独自echoで古い出力排除、Compile and Runクリックから新出力と同一ディレクトリpromptまで。初回compileあり・無変更なしを独立監査。
- 3つの測定ソースを各訪問内に保存しSHA一致を再検証。応答HTTPエラーなし。core輸送は別途復号SHAを検証。
- **製品間差異**: 公開sysroot v0.2.0/候補v0.2.1。候補はcoherent clock/worker reset、waiter-aware+batching、read-coalescing、single-init、traceoff、dev assembly/512MiB。異なる製品バイト列の比較であって、同一ツールチェーンに単一パッチだけ適用したマイクロベンチマークではない。

## 結果（ms）

| 操作 | 公開版2回 | 候補2回 | 公開中央値 | 候補中央値 | 候補/公開 |
|---|---|---|---:|---:|---:|
| 初回 | 7463.21, 7663.56 | 4306.58, 4254.21 | 7563.38 | 4280.40 | 0.566 |
| 変更なし | 1475.05, 2282.34 | 617.86, 544.87 | 1878.69 | 581.36 | 0.309 |

今回の観測中央値は初回43.4%短縮、変更なし69.1%短縮。各版2訪問のみで統計的保証ではない。CI候補/devの比較であり将来のO3版へ結果を転用しない。

## 準備条件を揃え直した追加測定（round30後）

published-source-candidate-abba-quiet の全4訪問がexit0、独立した生データ監査もPASS。画面上の起動表示が消えるまで待ち、ソース編集後にターミナルが1秒静止することを両版で要求。時間計測はその後のクリックから開始。前の比較とは準備条件が異なるため、数値を混ぜない。

| 操作 | 公開版2回(ms) | 候補2回(ms) | 公開中央値(ms) | 候補中央値(ms) | 候補/公開 |
|---|---|---|---:|---:|---:|
| 初回 | 7283.14, 7694.73 | 7956.31, 6880.31 | 7488.94 | 7418.31 | 0.991 |
| 変更なし | 979.19, 1209.98 | 475.37, 1409.50 | 1094.59 | 942.44 | 0.861 |

この追加測定では初回はほぼ同程度、無変更は中央値で13.9%短い。ただし各2訪問にすぎず、候補の一方の訪問は公開版より遅い。以前の43.4%/69.1%短縮は今回再現しておらず、安定した高速化の保証として扱わない。準備条件の変更と実行時変動の寄与はこのデータだけでは分離できない。目的に対して確認できたのは同条件の実測比較と候補の機能的正しさであり、起動30秒達成ではない。

## 正しさと制約

公開版は別の4回プローブで編集後に旧出力が返り、正しさの失敗。編集後を高速成功として比較しない。候補は別の4回プローブで全文一致、新出力、prompt、compile pattern true,false,true,falseを確認済み（candidate-common-ui-clear/audit.json）。共通UIは構造化exitCode/VFSack/内部generationを持たず、成功exitCode=0を捏造しない。基準版の内部改変はしていない。

## 証拠

- published-candidate-abba-dev/{result.json,audited-summary.json,1-published/,2-candidate/,3-candidate/,4-published/}
- 各訪問result.json: 生DOM変更履歴・ソース・URL応答・時刻・ブラウザ条件、測定ソース3ファイル
- public-snapshot.json / public-snapshot-core-verified.json / source-candidate-core-verified.json
- PUBLIC-EDIT-FAILURE.md / candidate-common-ui-clear/{result.json,audit.json}

**起動条件は未達**: 同候補のCI実補完・診断45.5/45.3秒。30秒達成と最終候補の比較確認まで目標を完了扱いしない。
