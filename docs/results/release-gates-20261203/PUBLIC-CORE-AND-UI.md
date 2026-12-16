# 公開coreの固定と実UI補完確認

2026-12-03 JST。公開URL https://rubrc.pages.dev/ 、Chrome150.0.7871.24、新規ブラウザ1280×900、hardwareConcurrencyヒント4。`node scripts/ci/probe_public_ui.mjs docs/results/release-gates-20261203/public-ui-probe-sendchar` exit0（スクリプトはcompletion timeoutを記録して終了するためexit0は成功判定ではない）。

## 観測

- 公開UIのシェルpromptまで40014ms。その後キーボードで `fn main() { let _ = std:: }` を入力し、std::直後でCtrl+Space。60秒以内に要求したalloc/collections/thread候補は出ず、スクリーンショットはLoading...。テストAPIやアプリの内部状態は改変していない。
- これは1回のローカル公開ネットワーク観測であり、普遍的な公開版障害や候補の優位性を証明しない。以前のプローブ2件は測定器APIの誤りで失敗し、今回とは分けて保存。
- 公開版のCargo比較は補完成功を前提にすると進められない可能性がある。Cargo操作は独立に確認し、公開版の起動失敗を不当にCargo失敗扱いしない。

## 実際に配信されたcore

ブラウザresponseから `assets/vfs.core-G3YEEGQv.wasm.br.json` と3partsを特定。curl -fLsSでtarget/release-gates-20261203/public/assetsへコピーし、既存verify_core_transport.mjsで順序/サイズ/復号を検査（exit0）。結果public-core-verified.json。

- 圧縮55915173bytes、SHA256 2dbd45b4cc53febcc0c977dba90212f24824581f03b0b933ca897655c29c12f5
- 復号384235902bytes、SHA256 17e8b0d6e94d414d77cb713f8e6a788279961a3cc05f1b67b33ebd628adc3c62
- 候補core8fac4d3c...とは異なる。公開coreを候補dev baselineで代用しない。

今後はJS/外部sysrootも固定し、同一runner/viewport/cache/network条件のUI Cargo測定へ。公開coreを手直しして比較のbaselineにしない。ソースcommitはまだ不明だが、coreバイト同一性は確定できた。全背景ジョブ回収済み。
