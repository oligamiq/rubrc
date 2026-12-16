# 起動・Cargo 計測で同じ失敗を繰り返さないために

2026-12-16 JST · Rubrc v2.0.0-beta.1 の検証から。次の最適化を試す人と、結果をレビューする人向け。

**最初に確認するのは、何を起動したか。** [30 秒以内だった記録](results/release-gates-20261203/LANG-OWNER-FINAL.md)は、`789bbe6d` から生成した非公開の候補（SHA-256 `4a54eb9bc062da2d069b66ea773d0c549e6f1fb47f83835bd0f0131f63c2856b`）のもの。`main`、通常ビルド、公開ページは別物。コード・設定・配布物が変わったら測り直す。CI 成功やマージだけで公開済みとは判断しない。

## 再実行を決める前に

1. [調査履歴](results/release-gates-20261203/CURRENT.md)と直近の失敗ログを探す。過去の「次に実行」は当時のメモなので、まず対象 run・attempt の終了状態と保存済み成果物を確認する。
2. 前回から変える条件を一つ書く。例：「復元した ID の値ではなく、編集後に関連型の定義位置を引けるか調べる」。同じ入力で再試行するなら、一時障害の根拠か、ばらつきを調べる回数と集計方法を先に記録する。
3. 実行ごとに新しい出力先を使う。元ログ、失敗、タイムアウト、未計測を残し、失敗分を成功分で置き換えない。ビルド元の SHA、依存の固定リビジョン、フラグ、ブラウザ、コマンド、成果物のハッシュを記録する。

## 症状別の停止条件と次の一手

| 症状・落とし穴 | 次に確認すること |
| --- | --- |
| キャッシュの往復と単体テストは通るが、最初の inlay hint で `TypeAliasId` が未登録になる | [失敗例](results/release-gates-20261203/LANG-ITEM-ID-FAILURE-ROUND61.md)では 5 件合格後に発生。Salsa の検査を外さない。最終結果の ID を丸ごと保存せず、[親宣言と impl の選択だけを保存](results/release-gates-20261203/LANG-OWNER-ROUND62.md)し、子 ID は通常の問い合わせで再構築する。復元・編集後の実参照、空でないヒント、補完、型エラー、stderr の panic 不在まで[ネイティブで確認](results/release-gates-20261203/LANG-OWNER-NATIVE-RESULT-ROUND63.md)してから、対象 Wasm 自身でブラウザ用キャッシュを生成する。 |
| 復号サイズは一致するのにコンパイルできない、または最終 SHA が異なる | 問題の展開物は隔離し、上書き・手修正しない。元 ZIP 全体を配布側のダイジェストと照合し、[ZIP 直接監査](../scripts/ci/audit_owner_checkpoint_zip.py)で各出力とマニフェスト、独立に復号した配布コアを確認する。[初回展開の 2 バイト差](results/release-gates-20261203/lang-owner-48978968051/first-extraction-mismatch.json)は原因不明。[元 ZIP の 12 件は一致](results/release-gates-20261203/lang-owner-48978968051/independent-finish.json)した。デコーダ故障と断定しない。 |
| メモリ使用量や転送区間は改善したが、起動全体は遅い | [Brotli の線形メモリ容量](results/release-gates-20261203/BOUNDED-BROTLI-ROUND66.md)はプロセス全体のメモリではない。[転送の計測](results/release-gates-20261203/BRIDGE-ROUND67.md)では対照側が 300 秒で失敗した。片側だけの成功、計測コード入りの結果、旧コアでの改善を採用根拠にしない。無計装の同一条件で再確認する。 |
| CI は緑だが検証ログがない、または再集計できない | 終了コードだけでなく、監査 JSON の中身、件数、各段階の run・attempt・SHA と順序を突き合わせる。[シンボリックリンク経由で CLI が動かなかった例](results/release-gates-20261203/LANG-OWNER-NATIVE-RESULT-ROUND63.md)や、[別工程が同名ログを上書きした例](../verification/CI.md)がある。不正入力を拒否することも確認する。 |

## 計測を合格と呼ぶ前に

- **起動**：コールドと再読み込みの両方で `endToEndMs ≤ 30000`。`readyMs` で時計を止めない。オーバーレイ消失、実際の `std::` 補完、型エラー表示、撮影、ソース復元まで含める。再検証では編集前に対象エラーがなく、編集後に同じ URI・更新後の文書に対して新しい診断が届いたことを[確認する](../scripts/ci/audit_fresh_startup.mjs)。
- **公開版比較**：公開スナップショットをサイズ・ハッシュで固定し、同じ候補アーカイブを使う。同じホスト・ブラウザ・課題・待機条件で公開→候補→候補→公開と直列実行する。新しい出力とプロンプト復帰までを測り、初回と無変更を分ける。候補では別途、初回→無変更→編集→無変更でコンパイル有・無・有・無と出力内容を確認する。[比較条件](../scripts/ci/audit_cargo_conditions.mjs)
- **報告**：今回の中央値は初回 **42.95% 短縮**、無変更 **35.90% 悪化**。各製品 2 回で sysroot も異なる。初回だけを示したり、特定の最適化の効果と断定したりしない。端末の観測はプロセス終了コードの取得ではない。
- **統合**：版更新ではルート・`lib`・`page` の manifest と npm lock の自パッケージ欄、ルート lock の workspace 欄を揃える。依存の同名バージョンを一括置換しない。マージ前に `origin/main` と比較し、[メモリロック検証](../.github/workflows/memory-lock-verification.yml)の全 main 向け PR・main push・merge group・手動実行とチェック名を維持する。生成済み Wasm や手元の実験結果を一括でステージしない。

## 統合テストが失敗したら

- `startup overlay must be absent` で実際の値が `undefined` の場合、未記録と非表示を区別する。今回は[比較テストの正常系データ](../scripts/ci/summarize_graph_poll_pair_test.mjs)が古かった。合成データにだけ `overlayVisible: false` を明示した。実測ログを補完したり、[判定側](../scripts/ci/audit_startup_gate.mjs)で欠損を許可したりしない。異常系だけだと、想定外の理由で例外が出てもテストが通る。正常系と一緒に `node --test scripts/ci/{audit_startup_gate,summarize_graph_poll_pair}_test.mjs` を実行する。
- 新規チェックアウトで [Monaco の開発サーバーテスト](../scripts/monaco_worker_dev_server_test.mjs)が `ENOENT: ...rust-src.sha256` で止まったら、`node --test` はページの `predev` を実行しない点を確認する。ルートで `bun run rust-src:prepare-dev-asset` を先に実行するか、検証済みの `.sqfs` と対応する SHA-256 ファイルをセットで用意してから `node --test scripts/monaco_worker_dev_server_test.mjs` を実行する。空ファイルで代用しない。

## 保存済みの記録を再検証する（CI の再起動は不要）

リポジトリ直下で Bash と Node.js 24 を使用する。最後の `cmp` が無出力で終了コード 0 なら、[保存結果](results/release-gates-20261203/lang-owner-result.json)とバイト単位で一致する。これは過去の集計の再現であり、新しいビルドの性能試験や元 ZIP の再検査ではない。

```bash
set -euo pipefail
D=docs/results/release-gates-20261203
mkdir -p target
out=$(mktemp -d target/owner-audit.XXXXXXXX)
node --test scripts/startup_interaction_measurement_test.mjs \
  scripts/ci/{audit_fresh_startup,audit_startup_gate,audit_startup_archive_binding,audit_cargo_conditions,audit_cargo_producer,audit_public_ui_cargo,summarize_published_cargo_pair}_test.mjs
node scripts/ci/audit_owner_result.mjs "$D/lang-owner-48978968051" \
  "$D/lang-owner-cargo-49019733774" "$out/result.json"
cmp "$D/lang-owner-result.json" "$out/result.json"
```
