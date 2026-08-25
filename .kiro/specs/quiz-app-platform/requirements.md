# Requirements Document

## Introduction

本Specは、リポジトリ直下の`index.html`、`config.json`、`questions.json`の3ファイルで構成される問題集アプリ（Quiz_App）の**ベースライン要件**を定義する。記述対象は現行実装が実際に提供している振る舞いに限定し、未実装の構想は含めない。`index.html`はCSSとJavaScriptをインラインで保持する単一HTMLであり、外部ライブラリ、CDN、サーバー側処理には依存しない。既知の欠陥（Question_Setが0件のまま出題を開始した場合の停止など）も現行の振る舞いとしてそのまま記述する。本要件更新では`design.md`を変更しない。

## Glossary

- **Quiz_App**: リポジトリ直下から静的配信され、Home_Screen、Quiz_Screen、Result_Screenを提供する単一HTMLの問題集アプリケーション。
- **Config_File**: リポジトリ直下の`config.json`。Quiz_Appの識別子、表示設定、合格設定、模擬試験設定を保持するJSONオブジェクト。
- **Question_File**: リポジトリ直下の`questions.json`。Question_Bankをトップレベル配列として保持するJSONファイル。
- **appId**: localStorageの保存領域を分離するConfig_File内の文字列。
- **Question_Bank**: Question_Fileから読み込んだ全Questionの集合。
- **Question**: `id`、`category`、`basic`、`exam`、`explanation`を持つ問題データ。
- **Level_Content**: `question`、`choices`、`answer`を持つLevel別の問題内容。
- **Level**: `basic`または`exam`の難易度区分。
- **Mode**: `random`、`weak`、`exam-mode`の出題方式。
- **Question_Set**: 1回のQuiz_Sessionで出題するQuestionの並び。
- **Quiz_Session**: Question_Set生成からResult_Screen表示または途中終了までの1回の実行単位。
- **Progress_Store**: appIdごとの総解答数、正解数、模擬試験回数をlocalStorageへ保存する構成要素。
- **Weak_Store**: appIdおよびLevelごとの苦手Question IDをlocalStorageへ保存する構成要素。
- **Pass_Rate**: 合否判定に使用する整数正解率。Config_Fileの`passRate`から決まる。
- **Exam_Distribution**: Config_Fileの`examDistribution`で指定するカテゴリ別出題件数。
- **Home_Screen**: LevelタブとMode一覧、学習記録、苦手件数、リセット操作を表示する画面。
- **Quiz_Screen**: Question、進捗、採点結果、解説を表示する画面。
- **Result_Screen**: Quiz_Sessionの全体結果とカテゴリ別結果を表示する画面。

## Requirements

### Requirement 1: 起動、実行時設定の適用、および読み込み失敗

**User Story:** 学習者として、起動時に設定と問題データが適用された状態でホーム画面を利用し、読み込みに失敗した場合は失敗を認識したい。

#### Acceptance Criteria

1. WHEN Quiz_Appが起動した時、THE Quiz_App SHALL Config_Fileを取得してJSON解析した後にQuestion_Fileを取得してJSON解析する
2. WHEN Config_FileとQuestion_Fileの取得およびJSON解析が両方成功した時、THE Quiz_App SHALL `title`の値をヘッダー見出しとページタイトルへ設定する
3. WHERE Config_Fileが`theme`を保持する場合、THE Quiz_App SHALL `--theme-gradient`、`--theme-color`、`--theme-shadow`をCSSカスタムプロパティへ設定する
4. IF Config_Fileが`theme`を保持しない場合、THEN THE Quiz_App SHALL CSSカスタムプロパティを設定せずスタイル定義の既定配色を使用する
5. IF Config_Fileが`theme`を保持して`gradientFrom`、`gradientTo`、`shadow`のいずれかを欠く場合、THEN THE Quiz_App SHALL 欠落値を検査せず未定義値を含むCSSカスタムプロパティを設定する
6. IF Config_Fileが`title`を保持しない場合、THEN THE Quiz_App SHALL ヘッダー見出しとページタイトルへ「問題集」を設定する
7. WHEN 実行時設定が適用された時、THE Quiz_App SHALL `subtitle`の値（`subtitle`を保持しない場合は空文字）を副見出しへ設定する
8. IF Config_FileまたはQuestion_Fileの取得が失敗した場合、THEN THE Quiz_App SHALL コンソールへエラーを出力し、読み込み失敗と両ファイルを`index.html`と同一フォルダへ配置する必要があることを通知し、Question_Bankを0件に維持し、実行時設定の適用とホーム画面の記録表示更新を行わない
9. WHEN Quiz_Sessionの結果を集計する時、THE Quiz_App SHALL `passRate`の値（Config_Fileが`passRate`を保持しない場合は60）をPass_Rateとして使用する
10. WHILE 実行時設定が適用されていない状態、THE Quiz_App SHALL 副見出しに「読み込み中...」を表示する
11. WHEN ホーム画面の記録表示が更新された時、THE Quiz_App SHALL 両Levelの総解答数と正解率、模擬試験回数を保存値に基づいて表示する
12. IF 保存済みの学習記録が存在しない場合、THEN THE Quiz_App SHALL 両Levelの総解答数と模擬試験回数を0として表示する
13. IF Config_FileまたはQuestion_FileのJSON解析が失敗した場合、THEN THE Quiz_App SHALL Requirement 1.8と同一の失敗時の振る舞いを行う
14. IF Question_Setが0件の状態でModeが開始された場合、THEN THE Quiz_App SHALL Quiz_Screenを表示したまま1問目の描画を中断し、通知とHome_Screenへの復帰を行わない

### Requirement 2: LevelタブとMode選択

**User Story:** 学習者として、基礎固めとテスト対策のタブを切り替えて、Levelごとに用意されたModeを選びたい。

#### Acceptance Criteria

1. WHEN Quiz_Appが起動した時、THE Quiz_App SHALL `basic`タブを選択状態にして`basic`のMode一覧だけを表示する
2. WHEN Levelタブが選択された時、THE Quiz_App SHALL 選択されたLevelのMode一覧だけを表示する
3. WHEN Levelタブがクリックされた時、THE Quiz_App SHALL クリックされたタブ要素だけへ選択状態のスタイルを付与する
4. WHILE `basic`タブが選択されている状態、THE Quiz_App SHALL ランダムモードと苦手克服モードをこの順で表示する
5. WHILE `exam`タブが選択されている状態、THE Quiz_App SHALL 模擬試験モード、ランダムモード、苦手克服モードをこの順で表示する
6. WHEN Question_Setが生成された時、THE Quiz_App SHALL 開始操作で指定されたLevelのLevel_Contentを投影する
7. WHEN Levelタブが選択された時、THE Quiz_App SHALL Home_Screenの表示を維持する
8. WHEN Levelタブが選択された時、THE Quiz_App SHALL Question_Set、学習記録、苦手問題リストを選択前と同一に維持する
9. THE Quiz_App SHALL Quiz_SessionのLevelをタブの選択状態ではなく開始操作の引数から決定する

### Requirement 3: ランダムモード

**User Story:** 学習者として、出題数を選んでQuestion_Bank全体から無作為に出題させたい。

#### Acceptance Criteria

1. WHEN ランダムモードが選択された時、THE Quiz_App SHALL 10問、20問、30問、全問、キャンセルの選択肢を持つダイアログを表示して対象Levelを保持する
2. WHEN 10問、20問、または30問が選択された時、THE Quiz_App SHALL 選択件数とQuestion_Bank件数の小さい方の件数でQuestion_Setを生成する
3. WHEN 全問が選択された時、THE Quiz_App SHALL Question_Bankの全QuestionをQuestion_Setへ含める
4. WHEN キャンセルが選択された時、THE Quiz_App SHALL ダイアログを閉じ、Question_Setと保存データを操作前と同一に維持する
5. WHEN ランダムモードのQuestion_Setが生成された時、THE Quiz_App SHALL Questionを重複なく無作為順に配置する
6. WHEN Question_Setが生成された時、THE Quiz_App SHALL 現在位置を1問目、Quiz_Sessionの正解数を0、カテゴリ別正解数を0へ初期化してQuiz_Screenへ遷移する
7. IF 選択件数がQuestion_Bank件数を超える場合、THEN THE Quiz_App SHALL Question_Bankの全件を出題総数として使用する
8. IF Question_Bankが0件の場合、THEN THE Quiz_App SHALL Requirement 1.14の状態へ移行する

### Requirement 4: 模擬試験モード

**User Story:** 学習者として、本番と同じカテゴリ配分で出題される模擬試験を受け、受験回数を記録したい。

#### Acceptance Criteria

1. WHEN 模擬試験モードが開始された時、THE Quiz_App SHALL Exam_Distributionの各カテゴリについて指定件数と該当Questionの在庫件数の小さい方の件数を抽出する
2. WHEN 模擬試験モードのQuestion_Setが生成された時、THE Quiz_App SHALL Exam_Distributionに列挙されたカテゴリのQuestionだけを重複なく含める
3. WHEN 模擬試験モードのQuestion_Setが生成された時、THE Quiz_App SHALL 出題総数をカテゴリ別抽出件数の合計とする
4. THE Quiz_App SHALL `examQuestionCount`を出題数の決定に使用せず参考値として扱う
5. WHEN 実行時設定が適用された時、THE Quiz_App SHALL Exam_Distributionの全出題件数の合計を模擬試験モードの説明文へ表示する
6. IF あるカテゴリの在庫件数がExam_Distributionの指定件数を下回る場合、THEN THE Quiz_App SHALL 在庫件数分だけを抽出して他カテゴリの抽出を継続する
7. WHEN 模擬試験モードのResult_Screenが表示された時、THE Progress_Store SHALL 模擬試験回数を1加算する
8. WHEN 模擬試験モードが開始された時、THE Quiz_App SHALL Levelを`exam`に設定する
9. WHEN 模擬試験モードのQuestion_Setが生成された時、THE Quiz_App SHALL 抽出後の全Questionを無作為順へ並べ替える
10. WHEN 模擬試験モードのQuestion_Setが生成された時、THE Quiz_App SHALL Level `exam`のLevel_Contentを投影する
11. IF Config_Fileが`examDistribution`を保持しないか空である場合、THEN THE Quiz_App SHALL 合計出題件数を0として説明文へ表示する
12. IF Exam_Distributionが空であるか全カテゴリの在庫件数が0である場合、THEN THE Quiz_App SHALL Requirement 1.14の状態へ移行する
13. WHEN 模擬試験モードのQuestion_Setが生成された時、THE Quiz_App SHALL Exam_Distributionの全カテゴリを定義順でカテゴリ別集計へ登録し、在庫件数が0のカテゴリを出題数0として登録する

### Requirement 5: 苦手克服モードと苦手問題リスト

**User Story:** 学習者として、誤答したQuestionをLevelごとに記録し、記録された問題だけを繰り返し復習したい。

#### Acceptance Criteria

1. WHEN Questionの採点結果が誤答である時、THE Weak_Store SHALL 実行中Levelの苦手問題リストへ当該`id`が未登録である場合に限り末尾へ追加して保存する
2. WHILE Modeが`weak`である状態、WHEN Questionの採点結果が正解である時、THE Weak_Store SHALL 実行中Levelの苦手問題リストから当該`id`を削除し、残る`id`の相対順序を保持して保存する
3. WHILE Modeが`weak`である状態、WHEN 削除対象の`id`が苦手問題リストへ未登録である時、THE Weak_Store SHALL 削除後のリストを保存する
4. WHILE Modeが`weak`以外である状態、WHEN Questionの採点結果が正解である時、THE Weak_Store SHALL 苦手問題リストの読み出しと書き込みを省略する
5. WHEN Home_Screenの記録表示が更新された時、THE Quiz_App SHALL 両Levelの苦手問題リストの件数を表示する
6. IF 苦手克服モードの開始時に対象Levelの苦手問題リストが0件である場合、THEN THE Quiz_App SHALL 苦手問題が未登録であることを通知してHome_Screenを維持する
7. WHEN 苦手克服モードのQuestion_Setが生成された時、THE Quiz_App SHALL 苦手問題リストの`id`とQuestion_Bankの`id`の共通部分の各Questionを1問ずつ無作為順に含める
8. IF 苦手問題リストの`id`がQuestion_Bankに存在しない場合、THEN THE Quiz_App SHALL 当該`id`をQuestion_Setから除外する
9. WHEN 苦手克服モードのQuestion_Setが生成された時、THE Weak_Store SHALL 保存済みの苦手問題リストの内容を生成前と同一に維持する
10. IF 苦手問題リストの全`id`がQuestion_Bankに存在しない場合、THEN THE Quiz_App SHALL Requirement 1.14の状態へ移行する
11. WHILE Quiz_Sessionが進行している状態、THE Quiz_App SHALL Question_Setの要素列と出題総数をQuiz_Session開始時の値に維持する
12. WHEN 一方のLevelの苦手問題リストが更新された時、THE Weak_Store SHALL 他方のLevelの苦手問題リストを更新前と同一に維持する

### Requirement 6: 出題、採点、および画面内の進行

**User Story:** 学習者として、各Questionを一度だけ採点し、正解と解説を確認して次へ進みたい。

#### Acceptance Criteria

1. WHEN QuestionがQuiz_Screenへ表示された時、THE Quiz_App SHALL 現在位置（1始まり）と出題総数を進捗として表示する
2. WHEN QuestionがQuiz_Screenへ表示された時、THE Quiz_App SHALL 当該Questionの`category`を表示する
3. WHEN QuestionがQuiz_Screenへ表示された時、THE Quiz_App SHALL 実行中Levelの`question`を改行を保持して表示する
4. WHEN QuestionがQuiz_Screenへ初めて表示された時、THE Quiz_App SHALL 当該Questionの`choices`を無作為順に並び替え、`answer`を並び替え後の正解位置へ追従させる
5. WHEN QuestionがQuiz_Screenへ表示された時、THE Quiz_App SHALL 並び替え後の`choices`の全件を、1始まりの位置番号と「. 」と選択肢文字列を連結したラベルで表示する
6. WHILE 同一Questionが表示され続ける状態（採点後の再描画を含む）、THE Quiz_App SHALL 一度確定した選択肢の並び順と正解位置を変更しない
7. WHEN QuestionがQuiz_Screenへ表示された時、THE Quiz_App SHALL 解答状態を未解答へ戻し、解説と次操作を非表示にする
8. WHEN 未解答Questionの選択肢が選択された時、THE Quiz_App SHALL 選択肢の0始まり位置と並び替え後の`answer`の一致により正誤を判定する
9. WHEN Questionの採点が完了した時、THE Quiz_App SHALL 並び替え後の`answer`が指す選択肢を正解として識別できる表示にする
10. WHEN Questionの採点結果が誤答である時、THE Quiz_App SHALL 選択された選択肢を誤答として識別できる表示にする
11. WHEN Questionの採点が完了した時、THE Quiz_App SHALL 全選択肢を選択不可にして当該Questionの`explanation`を表示する
12. IF 採点済みQuestionの選択肢が選択された場合、THEN THE Quiz_App SHALL 正誤表示、解説、Quiz_Session集計、Progress_Store、Weak_Storeを最初の採点直後と同一に維持する
13. WHILE 現在位置が出題総数未満である状態、WHEN Questionの採点が完了した時、THE Quiz_App SHALL 次操作のラベルを「次の問題」として表示する
14. WHILE 現在位置が出題総数と等しい状態、WHEN Questionの採点が完了した時、THE Quiz_App SHALL 次操作のラベルを「結果を見る」として表示する
15. WHEN 現在位置が出題総数未満の状態で次操作が選択された時、THE Quiz_App SHALL 現在位置を1つ進めて縦スクロール位置を最上部へ戻す
16. WHEN Quiz_Screenの戻る操作が選択された時、THE Quiz_App SHALL Home_Screenだけを表示する
17. WHEN Quiz_Sessionが途中終了された時、THE Progress_Store SHALL 採点済みQuestionによる総解答数と正解数の更新を維持する

### Requirement 7: 結果表示と再挑戦

**User Story:** 学習者として、Quiz_Sessionの全体結果とカテゴリ別結果を確認し、同じ条件で再挑戦したい。

#### Acceptance Criteria

1. WHEN 最終Questionの次操作が選択された時、THE Quiz_App SHALL Result_Screenだけを表示する
2. WHEN Result_Screenが表示された時、THE Quiz_App SHALL Quiz_Sessionの正解数と出題総数を表示する
3. WHEN Result_Screenが表示された時、THE Quiz_App SHALL 正解数を出題総数で割った百分率を四捨五入した整数正解率を表示する
4. WHEN Result_Screenが表示された時、THE Quiz_App SHALL 整数正解率がPass_Rate以上である場合に合格ライン達成の表示を行い、Pass_Rate未満である場合に未達の表示を行う
5. WHEN Result_Screenが表示された時、THE Quiz_App SHALL カテゴリ別集計へ登録された各カテゴリを1件ずつ表示する
6. WHILE Modeが`random`または`weak`である状態、WHEN Result_Screenが表示された時、THE Quiz_App SHALL カテゴリをQuestion_Set内の初出順で表示する
7. WHILE Modeが`exam-mode`である状態、WHEN Result_Screenが表示された時、THE Quiz_App SHALL カテゴリをExam_Distributionの定義順で表示する
8. WHEN Result_Screenが表示された時、THE Quiz_App SHALL 各カテゴリの正解数と出題数をQuiz_Sessionの実測値として表示する
9. WHEN Result_Screenが表示された時、THE Quiz_App SHALL カテゴリ別正解数の合計を全体の正解数と一致させ、カテゴリ別出題数の合計を全体の出題総数と一致させる
10. WHEN Result_Screenが表示された時、THE Quiz_App SHALL 各カテゴリの達成率をバー長として表示し、達成率がPass_Rate以上の場合に達成色、Pass_Rate未満の場合に未達色を適用する
11. IF カテゴリの出題数が0である場合、THEN THE Quiz_App SHALL 当該カテゴリの達成率を0パーセントとして表示する
12. WHEN 再挑戦が選択された時、THE Quiz_App SHALL 直前と同一のModeで新しいQuestion_Setを生成し、現在位置を1問目、正解数とカテゴリ別正解数を0へ戻す
13. WHILE Modeが`random`である状態、WHEN 再挑戦が選択された時、THE Quiz_App SHALL 直前の出題総数とQuestion_Bank件数の小さい方の件数を使用し、Levelを最後にダイアログを開いた対象Levelから取得する
14. WHILE Modeが`exam-mode`である状態、WHEN 再挑戦が選択された時、THE Quiz_App SHALL Levelを`exam`として再生成し、Modeが`weak`である場合は実行中Levelとして再生成する
15. IF Modeが`weak`で再挑戦時の苦手問題リストが0件である場合、THEN THE Quiz_App SHALL 苦手問題が未登録であることを通知してResult_Screenを維持する
16. WHEN Result_Screenのホームに戻る操作が選択された時、THE Quiz_App SHALL Home_Screenだけを表示し、記録表示を保存値で更新し、縦スクロール位置を最上部へ戻す

### Requirement 8: 学習記録の永続化とリセット

**User Story:** 学習者として、解答実績と苦手問題をブラウザに保存して継続利用し、必要なときに初期化したい。

#### Acceptance Criteria

1. WHEN Questionの採点が完了した時、THE Progress_Store SHALL 実行中Levelの総解答数を1加算し、採点結果が正解である場合に正解数を1加算して保存する
2. WHEN 学習記録が保存された後に読み出された時、THE Progress_Store SHALL 保存時と同一の総解答数、正解数、模擬試験回数を返す
3. WHEN 苦手問題リストが保存された後に読み出された時、THE Weak_Store SHALL 保存時と同一の`id`集合を返す
4. WHEN Home_Screenの記録表示が更新された時、THE Quiz_App SHALL 各Levelの総解答数と模擬試験回数を保存値と同一の数値で表示する
5. IF あるLevelの総解答数が0である場合、THEN THE Quiz_App SHALL 当該Levelの正解率を「-%」として表示する
6. WHILE あるLevelの総解答数が1以上である状態、THE Quiz_App SHALL 当該Levelの正解率を四捨五入した0以上100以下の整数に「%」を付けた文字列として表示する
7. WHEN 学習記録のリセットが選択された時、THE Quiz_App SHALL 確認を提示して応答を待つ
8. WHEN 利用者がリセットを承認した時、THE Quiz_App SHALL 当該appIdの3キーだけを削除し、総解答数、模擬試験回数、両Levelの苦手件数を0、正解率を「-%」へ更新する
9. WHEN 利用者がリセットを取り消した時、THE Quiz_App SHALL localStorageの全キーと記録表示を取消前と同一に維持する
10. IF 対象のlocalStorageキーが存在しない場合、THEN THE Quiz_App SHALL 総解答数、正解数、模擬試験回数を0、苦手問題リストを空とする既定値を返し、当該キーを作成しない
11. THE Progress_Store SHALL 学習記録を`quiz_{appId}_stats`キーへ保存する
12. THE Weak_Store SHALL Level `basic`の苦手Question IDを`quiz_{appId}_weak_basic`キーへ保存する
13. THE Weak_Store SHALL Level `exam`の苦手Question IDを`quiz_{appId}_weak_exam`キーへ保存する
14. WHEN 1つのappIdの保存値が更新された時、THE Quiz_App SHALL 他のappIdに対応するlocalStorage値を更新前と同一に維持する
15. IF 保存済みの学習記録がJSONとして解析できないか必須キーを欠く場合、THEN THE Quiz_App SHALL 起動処理の失敗としてRequirement 1.8と同一の通知を行う

### Requirement 9: Config_FileとQuestion_Fileの構造前提

**User Story:** コンテンツ作成者として、Quiz_Appが前提とするデータ構造に従い、`config.json`と`questions.json`の差し替えだけで科目を切り替えたい。

#### Acceptance Criteria

1. THE Config_File SHALL `appId`、`title`、`subtitle`、`passRate`、`examQuestionCount`、`examDistribution`、`theme`をトップレベルキーとして保持する
2. THE Quiz_App SHALL `appId`をlocalStorageキーの名前空間として使用する
3. THE Question_File SHALL 各Questionの`category`をExam_Distributionのキーのいずれかと文字列完全一致させる
4. THE Question_File SHALL 各Questionに`id`、`category`、`basic`、`exam`、`explanation`を保持し、`basic`と`exam`に`question`、4件の`choices`、0以上3以下の`answer`を保持する
5. WHEN QuestionがQuiz_Screenへ表示された時、THE Quiz_App SHALL `choices`を出題ごとに無作為順へ並び替えて表示し（要件6.4〜6.6参照）、`basic`と`exam`で共通の`explanation`を使用する
6. IF Exam_Distributionのカテゴリに完全一致するQuestionが0件である場合、THEN THE Quiz_App SHALL 当該カテゴリを出題数0として扱い他カテゴリの抽出を継続する
7. THE Question_File SHALL `category`を`__proto__`および`constructor`以外の文字列として保持する
8. THE Question_File SHALL `category`をHTML特殊文字を含まない文字列として保持する

### Requirement 10: 静的配信と表示品質

**User Story:** 学習者として、スマートフォンまたはデスクトップの同一オリジン静的配信から、追加の実行環境なしでQuiz_Appを利用したい。

#### Acceptance Criteria

1. THE Quiz_App SHALL `index.html`、`config.json`、`questions.json`の3ファイルだけで全機能を提供し、アプリのコードが発行するネットワーク要求をConfig_FileとQuestion_Fileの2件に限定する
2. WHILE 表示領域幅が320 CSS px以上1280 CSS px以下である状態、THE Quiz_App SHALL Home_Screen、Quiz_Screen、Result_Screenの文書横方向スクロール量を0 CSS pxに維持する
3. THE Quiz_App SHALL 本文表示領域を最大幅600 CSS px、内側余白16 CSS pxとして水平方向中央へ配置する
4. THE Quiz_App SHALL 表示倍率の利用者操作を無効化し、文字サイズの自動調整倍率を100パーセントに固定する
5. WHEN 未解答Questionの選択肢が選択された時、THE Quiz_App SHALL 選択操作から100ミリ秒以内に正誤表示の描画を完了する
6. WHEN 未解答Questionの選択肢が選択された時、THE Quiz_App SHALL 選択操作から100ミリ秒以内に解説の描画を完了する
7. WHEN Question_Bankが240件のQuestionを保持する状態でQuiz_Appがローカルの静的HTTP配信から起動した時、THE Quiz_App SHALL 1000ミリ秒以内にHome_Screenを操作可能な状態で表示する
8. THE Quiz_App SHALL Service Workerおよびキャッシュマニフェストを使用せずに全機能を提供する
9. WHILE 同一オリジンの静的HTTP配信から提供されて外部ネットワークが遮断されている状態、THE Quiz_App SHALL Home_Screen、Quiz_Screen、Result_Screenの全機能を提供する
10. IF Config_FileまたはQuestion_Fileが取得できないオリジンからQuiz_Appが開かれた場合、THEN THE Quiz_App SHALL Requirement 1.8と同一の失敗時の振る舞いを行う
