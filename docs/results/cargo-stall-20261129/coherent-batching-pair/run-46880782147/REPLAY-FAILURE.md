# 比較再開の結果：初回Cargo停止は再現せず、OFFのプロンプト判定が失敗

2026-12-02 JST。CI46880782147、共通ソース8d384abbe649e14d4d03be0695be4d4a1d32b74b。両ビルド成功、replayジョブ143478856879はexit1。`gh run download ... --name coherent-paired-evidence`で全成果物をreplay-evidenceへ回収、ジョブログはreplay-job.log。監視/転送ジョブはすべて回収済み。

## 観測

- A-B-B-A全4セッションで初回Cargoは成功判定（OFF 8148.64/8313.80ms、ON 4742.28/5527.14ms）。以前のOFF/ON共通初回停止はこの候補で再現しなかった。
- ONの2セッションは各4実行、キャッシュ再利用、編集反映、実行後補完・診断が成功。既存auditCargoCaptureで生データ再計算もPASS、successful-on-raw-audits.jsonに保存。
- OFF先頭は変更なし再実行、OFF末尾は編集後実行で約180秒の観測タイムアウト。両方ともfresh marker、run→idle、同じgenerationが成立し、prompt一致のみfalse。次の実行とpost-Cargo検査には進まなかった。
- 失敗時のbaseline promptは `/ $`、返却された行は `/ $ [vfs-shell-debug] prompt:return tid=ThreadId(2)`。生端末には新規出力とFinished/Running、対応するcontext_idのstatus=0、返却プロンプトがある。
- inspectCargoEvidenceはpromptを文字列完全一致で比較する。一方setupのisCargoPromptはdebug opt-in時に両表現を認める。短い描画途中のbare promptをsetupが捕捉すると、完成後のdebug suffix付きpromptとの一致が永久に成立しない。
- 失敗2件について保存済み全データを変えず、比較対象promptだけ実際の返却行に置換したオフライン診断では成功判定になる。off-prompt-mismatch-diagnostic.json。これは判定器の原因切り分けであり、元の失敗結果の書換えや完了時間への置換ではない。

## 制約と次の対応

完全な16実行は揃わず、事前規定の比較集計は不成立。180秒をCargo実行時間として扱わず、成功した部分だけで非劣化を主張しない。ページ開始から補完・診断までOFF約80–84秒、ON約58–59秒で全8visitが30秒超。公開条件は未達。

次はdebug opt-in時のみ既知suffixを厳密に正規化し、同じディレクトリのbare/decorated promptを同等に扱う限定的ハーネス修正と回帰テスト。新規marker後のprompt・run/idle・generation・失敗検知を維持し、不明suffix/別ディレクトリは拒否。保存済み失敗2件を回帰fixtureにする。必要なら検証済み同じ成果物を再利用して完全ABBAを再測定（ビルドやランタイム変更は不要）。公開/デフォルト変更なし。
