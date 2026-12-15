# 起動30秒と公開版基準のCargo比較：同一候補で完了

2026-12-13 JST（実行日 2026-12-12 UTC）。[候補ビルドと初回計測 48978968051](https://github.com/oligamiq/rubrc/actions/runs/48978968051) と [比較・再計測 49019733774](https://github.com/oligamiq/rubrc/actions/runs/49019733774) はいずれも attempt 1。公開はしていない。以下はこの非公開候補の計測結果で、全環境の性能保証やリリース承認ではない。

## 起動：全4回で30秒以内

| 計測 | コールド | 再読み込み |
|---|---:|---:|
| [生成時](<lang-owner-48978968051/startup/startup/result.json>) | 23.816 秒 | 26.265 秒 |
| [Cargo比較後](<lang-owner-cargo-49019733774/startup-recheck/result.json>) | 20.299 秒 | 21.846 秒 |

各セッションは新規ブラウザで、同じURLへの初回と2回目のナビゲーション。計測はナビゲーション開始から、グラフ完成、診断・インレイヒントのバージョン一致、起動オーバーレイ消失、実画面での標準ライブラリ補完、型エラー確認、スクリーンショットとソース復元を含む `endToEndMs`。`readyMs` で打ち切っていない。各回12件の補完を観測。最長でも制限まで3.735秒残った。

生成時は表示を検査し、比較後はさらに対象ドキュメントのソース・モデル版と通知数も記録。[再検証](<lang-owner-cargo-49019733774/fresh-startup-audit.json>)で両回ともモデル版28→72、診断通知数は11→26、13→26。`std::` の補完時にはなかった `expected u32, found &'static str` が型エラー入力後に出現。モデル版はLSP通信上の版ではない。[補完の画面](<lang-owner-cargo-49019733774/startup-recheck/cold-completion.png>)、[診断の画面](<lang-owner-cargo-49019733774/startup-recheck/cold-diagnostic.png>)。失敗や予算超過を除外していない。別の旧コアを使った[試験と失敗](<BRIDGE-ROUND67.md>)はこのアーカイブの試行ではない。

## Cargo：初回は短縮、無変更の再実行は悪化

| UI 操作 | 公開版 2回（ms） | 候補 2回（ms） | 公開版中央値 | 候補中央値 | 所要時間の変化 |
|---|---|---|---:|---:|---:|
| 初回 | 4748.64, 4214.96 | 2780.01, 2333.69 | 4481.80 ms | 2556.85 ms | −42.95% |
| 無変更 | 843.75, 1040.97 | 762.01, 1799.28 | 942.36 ms | 1280.65 ms | **+35.90%** |

[ABBAの全記録](<lang-owner-cargo-49019733774/cargo-abba/audited-summary.json>)。各製品2セッションの記述的中央値。無変更は候補内でもばらつきが大きく、常に同じ差になるとは言えない。公開版の外部sysrootはv0.2.0、候補はv0.2.1。ツールチェーンを差し替えず、同じ条件で製品全体を比較した。単一最適化の効果やコンパイラ単体の時間ではない。

[別セッションの4連続実行](<lang-owner-cargo-49019733774/candidate-four-run/audit.json>)：初回3331.54、無変更977.33、編集後798.99、編集後無変更199.11 ms。コンパイル表示は順に有・無・有・無。各回で期待値と一意の出力、同じディレクトリのプロンプト復帰を確認した。これは公開UIでの観測であり、構造化された終了コードは取得していない。

[条件監査](<lang-owner-cargo-49019733774/comparison-conditions.json>)：公開サイトから取得した[83リソース](<public-snapshot.json>)をサイズ・SHA-256照合後、同一ホストで両製品をローカル配信し、公開→候補→候補→公開を直列実行。Linux 7.0.0-1020-azure / AMD EPYC 9V45、Node 24.22.2、Chrome 150.0.7871.24、1280×900、並列度ヒント4、同一メモリ監視。両側で同じ測定コード、`wasm32-wasip1` 選択、起動表示消失、ソース往復照合、変更時の端末静止1秒、実行ごとの新規マーカーを確認。時間は各回の Compile and Run 操作から新規出力とプロンプト復帰まで。起動はCargo時間に含めない。依存なしの平方和と `assert_eq!`、編集で上限100→101・期待値338350→348551。候補だけを事前に温めないよう起動再計測は4連続実行後。

## 同一性と再現方法

- 候補 `789bbe6de5f0535e75837e6caba468c051d3e324`、ブランチ `perf/lang-owner-startup-20261212`。実験対象は[親宣言・impl選択の永続化](<LANG-OWNER-NATIVE-RESULT-ROUND63.md>)。ネストしたIDは通常の問い合わせで再構築。ロック・検証を無効化していない。旧コアのBase64、Brotli解放、MessageChannel実験は含まない。
- [アーカイブ](<../../../target/release-gates-20261203/lang-owner-48978968051/preview/preview.tar.gz>) SHA-256 `4a54eb9bc062da2d069b66ea773d0c549e6f1fb47f83835bd0f0131f63c2856b`。[ローカル234ファイル](<lang-owner-48978968051/local-identity.json>)と比較の前後の全ファイルが一致。[5分割Brotli](<lang-owner-48978968051/local-transport.json>)は復号499527356 bytes、SHA-256 `b5b0b5c9a16e85ee3c06c83233e62ced9799e5aa3c3efd2b0bf5e490335ffa61`。[Wasm生成キャッシュ](<lang-owner-48978968051/cache-audit.json>)の2部結合35300020 bytesを生成ログと照合。ブラウザでは4回とも検証済みMessagePack 35100850 bytesを読み込みマージ。配布ファイル長とペイロード長は別。
- [ビルド環境](<lang-owner-48978968051/finish/build-identity.txt>)、[最適化設定](<lang-owner-48978968051/finish/optimization-profile.json>)、[全段階の順序](<lang-owner-48978968051/ordered-outputs.json>)。各段階の成功したwasm-opt呼び出しの `cacheProof` について同一run/attempt/source、以前の全要素が順にヒットしキー・出力SHA・生成段階が一致、新規要素だけが当該段階で生成されたことを照合。下記のcomponent照合には最終キャッシュに含まれる同じ10件を使用し、component ZIPを別途保存したとは扱わない。
- 追加照合で、最初にローカル展開した最適化キャッシュの最終出力に限り、[2バイトの差](<lang-owner-48978968051/first-extraction-mismatch.json>)が見つかった。原因は未確定で、この展開物は再利用しない。計測したプレビューとは別のファイル。GitHubから元のZIPを再取得し、全体SHA-256がAPI記録 `d912f1b02dbf2a3e60d43dda56112ba17ba4ce9e598cff3b8e259487247e4958` と一致。ZIPから直接読み出し、[12件すべての出力とマニフェスト、最終コアと計測したプレビューの一致](<lang-owner-48978968051/independent-finish.json>)を確認した。候補・計測結果の修正や差し替えはない。
- 比較ハーネス `e96a6d3674f36e4c34132b5adc439d499f35b9d6`。[比較手順](<../../../.github/workflows/final-candidate-cargo.yml>)、[独立集計](<lang-owner-result.json>)、[22件のテスト](<lang-owner-48978968051/gate-tests.log>)。集計時点のローカル監査は、生成時と再計測を別に扱い、計測用トレースを拒否。公開版比較の測定コードは記録したハッシュと完全一致。

実行コマンド（再取得時は新規ディレクトリを使用。CIの保管期限は[生成物一覧](<lang-owner-48978968051/artifacts-final.json>)と[比較記録](<lang-owner-cargo-49019733774-artifacts.json>)参照。ローカルに保存した記録だけで最後の独立集計を再実行可能）：

```bash
set -euo pipefail
D=docs/results/release-gates-20261203
B=$D/lang-owner-48978968051
T=target/release-gates-20261203/lang-owner-48978968051
C=$D/lang-owner-cargo-49019733774
S=789bbe6de5f0535e75837e6caba468c051d3e324
# 実施済みのCI起動（既存結果の監査だけなら再起動不要）
gh workflow run stdlib-cache-ci.yml --ref perf/lang-owner-startup-20261212 -f mode=lang-owner-startup-candidate
gh workflow run stdlib-cache-ci.yml --ref perf/lang-owner-cargo-20261213 -f mode=final-candidate-cargo -f preview_run=48978968051
for p in seed lower component finish; do gh run download 48978968051 -n lock-build-batching-on-$p -D "$B/$p"; done
for p in seed lower finish; do gh run download 48978968051 -n checkpoint-batching-on-$p -D "$T/$p"; done
gh run download 48978968051 -n checkpoint-startup-measurements -D "$B/startup"
gh run download 48978968051 -n lock-preview-batching-on -D "$T/preview"
gh run download 49019733774 -n final-candidate-cargo-49019733774 -D "$C"
prev=seed
for p in lower component finish; do
  node scripts/ci/audit_lang_owner_patch.mjs "$B/$p" "$B/$prev"
  node scripts/ci/audit_impl_index_patch.mjs "$B/$p" "$B/$prev"
  node scripts/ci/audit_wvl_order_patch.mjs "$B/$p"
  prev=$p
done
node scripts/ci/audit_optimizer_checkpoint.mjs "$B/seed" "$T/seed" "$S" seed 8 "$B/seed/independent-checkpoint.json"
node scripts/ci/audit_optimizer_checkpoint.mjs "$B/lower" "$T/lower" "$S" lower 1 "$B/lower/independent-checkpoint.json" "$B/seed/independent-checkpoint.json"
node scripts/ci/audit_optimizer_checkpoint.mjs "$B/component" "$T/finish" "$S" component 1 "$B/component/independent-checkpoint.json" "$B/lower/independent-checkpoint.json"
for p in seed lower component; do cmp "$B/$p/independent-checkpoint.json" "$B/$p/checkpoint-audit.json"; done
node scripts/ci/audit_finish_continuation.mjs "$B/finish" "$B/component/independent-checkpoint.json" "$S" "$B/finish-trace.json"
# 独立したバイト照合には最終ZIPを直接使う。最初のローカル展開物は判定に使わない。
Z=.rubrc-cache/owner-16633529531.zip
gh api repos/oligamiq/rubrc/actions/artifacts/16633529531/zip > "$Z"
python3 scripts/ci/audit_owner_checkpoint_zip.py "$B" "$Z" "$B/independent-finish.json"
# Extract the verified archive using tarfile.extractall(..., filter='data') into a fresh candidate directory.
python3 scripts/ci/verify_preview_archive.py "$T/preview/preview.tar.gz" "$T/candidate" "$B/local-identity.json"
node scripts/ci/audit_candidate_metadata.mjs "$T/candidate" "$S" "$B/local-metadata.json"
node scripts/ci/verify_core_transport.mjs "$T/candidate"/assets/vfs.core-*.wasm.br.json
node scripts/ci/audit_startup_archive_binding.mjs "$B/startup/downloaded-preview-sha256.txt" "$T/preview/preview-sha256.txt" "$B/startup/startup/result.json" "$B/preview-binding.json"
node scripts/ci/audit_owner_result.mjs "$B" "$C" "$D/lang-owner-reaudit.json"
cmp "$D/lang-owner-result.json" "$D/lang-owner-reaudit.json"
```
