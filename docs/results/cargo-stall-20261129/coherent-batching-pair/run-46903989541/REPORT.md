# 修正候補のOFF/ON比較：全16回成功、公開条件は未達

作成：2026-12-03 JST。測定：2026-12-02 23:34:13–23:42:53 JST。CI [46903989541](https://github.com/oligamiq/rubrc/actions/runs/46903989541)、replayジョブ143541016537成功（9m19s）。

## 結論

停止原因調査・限定修正・比較再開という範囲は完了した。再利用rustcワーカーの終了フラグを入口でリセットし、通常ファイルの時刻更新を共通化した候補で、OFF/ONとも初回・変更なし・編集後・編集後の変更なしが完了した。全4セッションのコンパイル有無はtrue,false,true,false。実行後の補完・診断も全セッションで確認し、ページエラーは0。

これは公開版の更新承認ではない。ページ開始から実際の補完・診断まで全8回が30秒を超え、公開版とのCargo非劣化も未証明。公開デプロイ・機能のデフォルト有効化・独立メモリ化は行っていない。

## 入力と再現手順

- 成果物：CI46880782147で作った同じOFF/ONプレビューを再利用。Wasm再ビルドなし。
- 成果物ソース：8d384abbe649e14d4d03be0695be4d4a1d32b74b。
- 測定ハーネス：8294507f51d008b99e8e9061f24ed2e911973b5c。前回のbare/debugプロンプト描画差を明示的opt-in時だけ正規化。
- 両側waiter-awareロック、rustc-worker-entry-reset+mutable-file-clock、dev統合、512MiB、最終core最適化なし。変更点はバッチ処理OFF/ON。固定WVL77f45543、analyzer07e8d30e。
- Ubuntu24.04 CI、Chrome150.0.7871.24、同一ランナーでOFF→ON→ON→OFF。各ブラウザは独立。hardwareConcurrencyヒント4、crossOriginIsolated=true、1280×12000の診断用viewport。
- Dispatch: `gh workflow run stdlib-cache-ci.yml --repo oligamiq/rubrc --ref perf/memory-lock-batching -f mode=coherent-batching-pair -f preview_run=46880782147 -f memory_lock_gate_run=45130504077`。
- 回収: `gh run download 46903989541 --repo oligamiq/rubrc --name coherent-paired-evidence --dir docs/results/cargo-stall-20261129/coherent-batching-pair/run-46903989541/replay-evidence`。
- 監査: `node scripts/ci/summarize_coherent_pair.mjs docs/results/cargo-stall-20261129/coherent-batching-pair/run-46903989541/replay-evidence/coherent-paired/result.json`。exit0。

## Cargo測定結果

公開Compile and Runクリックから期待出力・返却プロンプト・run→idleの観測まで。単位ms。各側2サンプル、中央値は2点の平均。

| 操作 | OFFの2測定 | ONの2測定 | OFF中央値 | ON中央値 | ON/OFF |
|---|---:|---:|---:|---:|---:|
| 初回 | 5097.15 / 5059.92 | 4028.08 / 4467.90 | 5078.53 | 4247.99 | 0.836 |
| 変更なし | 778.69 / 693.73 | 653.37 / 657.29 | 736.21 | 655.33 | 0.890 |
| 編集後 | 1410.84 / 1547.06 | 1064.09 / 992.19 | 1478.95 | 1028.14 | 0.695 |
| 編集後の変更なし | 1157.40 / 1512.91 | 359.67 / 482.40 | 1335.16 | 421.04 | 0.315 |

この診断構成では全項目の中央値がONで短い。ただし2サンプル/側の記述的比較であり、統計的非劣化や一般的高速化の証明ではない。前回の失敗比較から都合のよい測定を混ぜていない。

## 30秒条件

| セッション | 初回アクセス→補完・診断 | リロード→補完・診断 |
|---|---:|---:|
| OFF 0 | 77.856秒 | 63.167秒 |
| ON 1 | 46.913秒 | 56.908秒 |
| ON 2 | 46.787秒 | 46.678秒 |
| OFF 3 | 64.726秒 | 63.293秒 |

全回不合格。Cargo後の補完は0.562–1.433秒、診断は0.641–0.952秒で応答したが、これをページ開始からの時間と混同しない。

## 証拠と限界

- [厳密集計・全16回の生データ監査](<docs/results/cargo-stall-20261129/coherent-batching-pair/run-46903989541/audited-summary.json>)：保存済みDOM/historyからmarker・prompt・generation・ソースSHA・compile/reuseを再計算。各側同じtarget/設定/ブラウザ、全4実行とpost-editorを要求。releaseGatePassed=false。
- [成果物・capture照合](<docs/results/cargo-stall-20261129/coherent-batching-pair/run-46903989541/replay-identity-capture-audit.json>)：ローカルで独立Brotli検証した前回のペアと一致。全16回samePage/sameTarget/sourceUnchanged、captureError=null、明示的正規化=true。結果JSONのSHAも保存。
- [生の比較結果](<docs/results/cargo-stall-20261129/coherent-batching-pair/run-46903989541/replay-evidence/coherent-paired/result.json>)と各操作のJSON、補完・診断スクリーンショットをそのまま保存。成功の構造化exitCodeは全回null。exit0を捏造しない。
- 前回CI46880782147は観測器のプロンプト不一致による失敗のまま保存。欠けた実行を補って成功へ変更していない。
- これらは複数修正を含む候補の確認であり、全障害の根絶や全POSIX動作を保証しない。FS作成競合/rename/unlink/権限/ディレクトリ時刻などの未検証範囲と、以前のLSP不正フレーム問題は残る。
- 公開版との同条件比較、30秒達成、十分な反復・別環境での確認は公開判断に別途必要。
