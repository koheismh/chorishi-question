# Design Document

## Overview

本設計は、リポジトリ直下の `index.html` / `config.json` / `questions.json` で構成される現行の問題集アプリ（Quiz_App）の**ベースライン設計**である。requirements.md に記述された現行の振る舞いを、実装済みコードの構造へ対応付けて明文化する。

設計方針は、依存ライブラリなしの単一 HTML SPA という現行構成を維持することである。requirements.md が3ファイル構成（要件10.1）を前提とするため、JavaScript/CSS の外部ファイル分割・バンドラ導入・フレームワーク導入はいずれも採用しない。Glossary の論理コンポーネントはファイル分割せず、`index.html` 内インラインスクリプトの関数グループを責務境界として識別する。

### 現行実装との対応

| Glossary の構成要素 | 現行実装の対応箇所（`index.html` インラインスクリプト） |
| --- | --- |
| Config_Loader | `init()`、`applyConfig()` |
| Question_Bank | グローバル `allQuestions` |
| Question_Set_Builder | `startRandomMode()`、`startExamMode()`、`startWeakMode()`、`shuffle()` |
| Grader | `selectAnswer()` |
| Progress_Store | `getStats()`、`saveStats()`、`storageKey()` |
| Weak_Store | `getWeakQuestions()`、`saveWeakQuestions()`、`addWeakQuestion()`、`removeWeakQuestion()` |
| リセット（両 Store の3キーを削除する横断処理） | `resetStats()` |
| Result_Reporter | `showResult()` |
| 画面遷移 | `showQuizScreen()`、`showQuestion()`（選択肢の並び替えに `shuffle()` を使用）、`nextQuestion()`、`goHome()`、`retryMode()`、`switchTab()` |
| ダイアログ | `showRandomModal()`、`closeModal()` |

## Architecture

### 全体構成

```mermaid
graph TB
    subgraph Dataset["Dataset（同一ディレクトリ）"]
        CFG[config.json]
        QST[questions.json]
    end

    subgraph App["index.html（単一HTML SPA）"]
        subgraph Load["初期化層"]
            CL[Config_Loader<br/>init / applyConfig]
        end
        subgraph Domain["ドメイン層"]
            QB[Question_Bank<br/>allQuestions]
            QSB[Question_Set_Builder<br/>random / exam / weak]
            GR[Grader<br/>selectAnswer]
        end
        subgraph Store["永続化層"]
            PS[Progress_Store]
            WS[Weak_Store]
        end
        subgraph View["表示層"]
            HM[ホーム画面]
            QZ[出題画面]
            RS[結果画面 / Result_Reporter]
            MD[出題数ダイアログ]
        end
    end

    LS[(localStorage<br/>quiz_appId_*)]

    CFG -->|fetch| CL
    QST -->|fetch| CL
    CL --> QB
    CL --> HM
    QB --> QSB
    QSB --> QZ
    QZ --> GR
    GR --> PS
    GR --> WS
    GR --> QZ
    QSB --> RS
    GR --> RS
    PS <--> LS
    WS <--> LS
    PS --> HM
    WS --> HM
    HM --> MD
    MD --> QSB
    RS --> QSB
    RS --> HM
```

### 起動シーケンス

`config.json` の解析完了後に `questions.json` を取得する直列実行である（要件1.1）。

```mermaid
sequenceDiagram
    participant B as ブラウザ
    participant I as init()
    participant F as fetch
    participant A as applyConfig()
    participant S as Progress_Store / Weak_Store

    B->>I: スクリプト末尾で init() 実行
    I->>F: fetch('config.json')
    F-->>I: レスポンス
    I->>I: JSON 解析 → CONFIG
    I->>F: fetch('questions.json')
    F-->>I: レスポンス
    I->>I: JSON 解析 → allQuestions
    I->>A: 実行時設定の適用
    A->>A: title / subtitle / theme / 模擬試験説明文
    I->>S: 学習記録・苦手件数の読み出し
    S-->>I: 既定値または保存値
    I->>B: ホーム画面を操作可能状態で描画
```

### 画面遷移

3画面は同一 DOM 上に並存し、`display` の切り替えのみで遷移する。常にちょうど1画面が表示状態になる。

```mermaid
stateDiagram-v2
    [*] --> Home
    Home --> Home: switchTab(basic/exam)
    Home --> Modal: ランダムモード選択
    Modal --> Home: キャンセル
    Modal --> Quiz: 出題数を選択
    Home --> Quiz: 模擬試験 / 苦手克服（苦手1件以上）
    Home --> Home: 苦手克服（苦手0件）→ 通知のみ
    Home --> Stalled: Question_Set が0件で開始
    Quiz --> Quiz: 次の問題
    Quiz --> Home: 戻る
    Quiz --> Result: 最終問題で「結果を見る」
    Result --> Quiz: もう一度挑戦
    Result --> Result: もう一度挑戦（weak かつ苦手0件）→ 通知のみ
    Result --> Home: ホームに戻る
```

`Stalled` は出題画面が表示されたまま1問目の描画が中断し、操作を受け付けなくなる状態である（要件1.14）。Question_Set の件数0を検査しないため生じる。到達条件は「読み込み失敗後のモード開始」「`examDistribution` が未定義・空、または全カテゴリの在庫0」「苦手リストの `id` が全件 Question_Bank に不在」「Question_Bank が0件」（要件3.8 / 4.12 / 5.10）。

## Components and Interfaces

シグネチャは実装済みのものである。

### Config_Loader

```js
async function init(): Promise<void>
function applyConfig(): void
```

- `init()`: 2ファイルを直列に fetch・JSON 解析し、成功時のみ `applyConfig()` → `updateStatsDisplay()` → `updateWeakCounts()` を実行。失敗時は `catch` で `console.error` と `alert` のみを行い、`allQuestions` は空のまま保持する（要件1.8 / 1.13）。`try` は表示更新までを含むため、保存済み学習記録の解析失敗も同じ `catch` に合流する（要件8.15）。
- `applyConfig()`: `CONFIG.title`（既定 `'問題集'`）をヘッダー `h1` と `document.title` に、`CONFIG.subtitle`（既定 `''`）を副見出しに設定し、`CONFIG.examDistribution` の値の総和を模擬試験モードの説明文に埋め込む（要件4.5 / 4.11）。`CONFIG.theme` が存在する場合のみ CSS カスタムプロパティ `--theme-gradient` / `--theme-color` / `--theme-shadow` を設定する。個々の色値は検査しないため、部分欠落時は `undefined` を含む値を設定する（要件1.5）。未指定時はカスタムプロパティを設定せず、CSS の `var(..., 既定値)` により既定配色が使われる（要件1.3 / 1.4）。
- Pass_Rate は集約時点で `CONFIG.passRate || 60` として参照する（要件1.9）。ロード時の正規化は行わない。

### Question_Bank

```js
let allQuestions: Question[]
```

`questions.json` の配列をそのまま保持する。並び順は JSON の記述順（カテゴリ単位でまとまった順）。

### Question_Set_Builder

```js
function startRandomMode(count: number): void   // count === 0 は「全問」
function startExamMode(): void
function startWeakMode(level: 'basic' | 'exam'): void
function shuffle<T>(array: T[]): T[]            // Fisher-Yates（非破壊）
```

3モード共通の生成手順:

1. Question_Bank から対象 Question を選ぶ
2. 選択中 Level のフィールドを投影して Question_Set 要素を作る（要件2.6 / 4.10）
3. 全体を `shuffle()` で無作為順に並べる（要件3.5 / 4.9 / 5.7）
4. `categoryResults` をカテゴリごとの `{ total, correct: 0 }` で初期化する
5. `currentIndex = 0`、`correctCount = 0` にリセットし、出題画面へ遷移する（件数検査はない）

Level 投影は次の形で行い、`explanation` は Level 非依存の共通値とする。`choices` はここでは JSON 定義順のまま複製し、並び替えは出題時（`showQuestion()`）に行う（要件6.4〜6.6 / 9.5）。

```js
{ ...question[level], id: question.id, category: question.category, explanation: question.explanation }
```

Question_Set 要素はモードごとに `allQuestions` から都度スプレッド複製されるため、`showQuestion()` が `answer` を並び替え後の位置へ書き換えても元の Question_Bank には影響しない。

モード別の差分:

| モード | 母集団 | 件数 | Level | `categoryResults` の登録範囲 |
| --- | --- | --- | --- | --- |
| `random` | Question_Bank 全件 | `count > 0` なら `min(count, 全件数)`、`count === 0` なら全件（要件3.2 / 3.3 / 3.7） | `randomModalLevel`（ダイアログを開いたタブの Level） | Question_Set に出現したカテゴリのみを初出順（要件7.6） |
| `exam-mode` | Exam_Distribution のキーに `category` が完全一致する Question（要件9.3 / 9.6） | カテゴリごとに `min(指定件数, 該当件数)` の総和（要件4.1 / 4.3 / 4.6） | 常に `exam`（要件4.8） | `examDistribution` の全カテゴリを定義順。在庫0も `0/0` で登録（要件4.13 / 7.7 / 7.11） |
| `weak` | 苦手リストの `id` に対応する Question。未発見は除外し、リスト自体は変更しない（要件5.8 / 5.9） | 解決できた `id` の件数 | 引数の Level | Question_Set に出現したカテゴリのみを初出順 |

模擬試験の出題数は `examDistribution` の総和のみから決まり、`examQuestionCount` は参照しない（要件4.4）。設定ファイル側で両者を一致させる運用は steering で担保する。

### Grader

```js
function selectAnswer(selectedIndex: number): void
```

- `answered === true` の場合は即 return（要件6.12）
- 正誤判定は `selectedIndex === currentQuestion.answer`。この `answer` は `showQuestion()` で並び替え後の正解位置へ更新済みの値である（要件6.8）
- 副作用の順序: Progress_Store の集計更新（要件8.1）→ 正解時のみセッション集計とカテゴリ集計を加算 → Weak_Store 更新（正解かつ `weak` モードなら削除、誤答なら追加）→ `saveStats()` → 選択肢の表示更新と `disabled` 化 → 解説表示 → 次操作ボタン表示（ラベルは最終問題なら「結果を見る」、それ以外は「次の問題」。要件6.9〜6.11 / 6.13 / 6.14）

### Progress_Store / Weak_Store

```js
function storageKey(suffix: string): string     // `quiz_${CONFIG.appId}_${suffix}`
function getStats(): Stats
function saveStats(stats: Stats): void
function resetStats(): void                     // confirm() の承認後に3キーを削除

function getWeakQuestions(level: Level): number[]
function saveWeakQuestions(level: Level, weak: number[]): void
function addWeakQuestion(level: Level, questionId: number): void     // 未登録時のみ末尾追加＋保存
function removeWeakQuestion(level: Level, questionId: number): void  // filter で削除、相対順序維持、常に保存
```

- キー未存在時は既定値を返し、その時点で書き込みを行わない（要件8.10）。
- Level ごとに別キー（`weak_basic` / `weak_exam`）を使うため相互に独立する（要件5.12）。
- `removeWeakQuestion()` は `filter` の結果を無条件に保存するため、対象 `id` が未登録でも書き込みが発生する（要件5.3）。`weak` モード以外の正解時は呼ばれないため、リストへの読み書きは発生しない（要件5.4）。

### Result_Reporter

```js
function showResult(): void
```

- `exam-mode` の場合のみ `stats.exams` を1加算して保存する（要件4.7。再挑戦ごとに加算される）
- スコアは `${correctCount} / ${total}`、正解率は `Math.round(correctCount / total * 100)`（要件7.2 / 7.3）
- 合否は `rate >= (CONFIG.passRate || 60)` で切り替える（要件7.4）
- カテゴリ別は `categoryResults` を**挿入順**に走査し、`correct/total` とバー幅 `catRate`%（`total === 0` は 0%）、色は `catRate >= passRate` で緑/赤（要件7.5 / 7.8〜7.11）
- 行は `innerHTML +=` の文字列連結で組み立てるため、カテゴリ名はエスケープされない。HTML 特殊文字を含まないことをデータ側の制約とする（要件9.8）
- 表示後にホーム画面の記録表示も更新する

### 表示・ナビゲーション

```js
function switchTab(tab: Level): void
function updateStatsDisplay(): void
function updateWeakCounts(): void
function showQuizScreen(): void
function showQuestion(): void
function nextQuestion(): void
function goHome(): void
function retryMode(): void
function showRandomModal(level: Level): void
function closeModal(): void
```

- `switchTab()` は2つのモード一覧の `display` を排他的に切り替えるだけで、Question_Set・学習記録・苦手リストには触れない（要件2.2 / 2.7 / 2.8）。`active` クラス付与は暗黙のグローバル `event` に依存するため、クリック経由でのみ正しく動作する（要件2.3）。
- `updateStatsDisplay()` / `updateWeakCounts()` は保存値をそのまま表示し、総解答数0の Level は正解率を「-%」とする（要件1.11 / 1.12 / 5.5 / 8.4〜8.6）。
- `showQuestion()` は当該 Question の `shuffledChoices` が未設定なら、`shuffle()` で選択肢のインデックス順を無作為化して `shuffledChoices` を生成し、`answer` を並び替え後の正解位置へ書き換える。設定済みなら再生成せず既存の並びを再利用する（採点後の再描画でも順序を保つため。要件6.4〜6.6）。その後、進捗 `${currentIndex + 1} / ${currentQuestions.length}`、カテゴリバッジ、問題文（CSS `white-space: pre-line` により `\n` を改行として表示）、`${i + 1}. ${choice}` 形式の選択肢（`shuffledChoices` を描画）を表示し、解説と次操作を非表示に戻して `answered = false` にする（要件6.1〜6.3 / 6.5 / 6.7）。`currentQuestions[currentIndex]` は無検査参照である。
- `nextQuestion()` は現在位置を進めて再描画し、`window.scrollTo(0, 0)` を呼ぶ。最終問題では `showResult()` へ遷移する（要件6.13 / 7.1）。
- `goHome()` は3画面の表示を切り替え、記録表示を更新し、スクロール位置を先頭へ戻す。出題画面の戻る操作と結果画面の「ホームに戻る」は同一関数を共有する（要件6.14 / 7.16）。
- `retryMode()` は Mode で分岐する。`random` は `startRandomMode(currentQuestions.length)` を呼び、Level は `randomModalLevel` から取り直される（`currentLevel` を引き継がない。要件7.12 / 7.13）。`exam-mode` は常に `exam`、`weak` は実行中 Level で再生成し、苦手0件なら通知して結果画面を維持する（要件7.14 / 7.15）。

## Data Models

### config.json（Dataset 設定）

```js
{
  appId: string,              // localStorage キーの名前空間
  title?: string,             // 既定 '問題集'
  subtitle?: string,          // 既定 ''
  passRate?: number,          // 0〜100 の整数（%）。既定 60
  examQuestionCount?: number, // 参考値。出題数決定には使用しない
  examDistribution?: {        // カテゴリ名 → 模擬試験での出題件数
    [category: string]: number
  },
  theme?: {
    gradientFrom: string,     // CSS 色。アクセント色にも流用
    gradientTo: string,
    shadow: string            // rgba 文字列
  }
}
```

### questions.json（Question_Bank）

```js
type Question = {
  id: number,                 // 1始まりの連番、重複なし
  category: string,           // examDistribution のキーと完全一致
                              // `__proto__` / `constructor` は使用不可（要件9.7）
                              // HTML 特殊文字 < > & " は使用不可（要件9.8）
  basic: LevelContent,
  exam: LevelContent,
  explanation: string         // 両 Level 共通
}

type LevelContent = {
  question: string,           // '\n' は改行として表示される
  choices: string[],          // 4件
  answer: number              // choices の 0 始まりインデックス
}
```

### 実行時状態（グローバル変数）

| 変数 | 型 | 意味 |
| --- | --- | --- |
| `CONFIG` | object | 実行時設定 |
| `allQuestions` | `Question[]` | Question_Bank |
| `currentTab` | `'basic' \| 'exam'` | 選択中タブ。書き込み専用で参照箇所がなく、Level は開始操作の引数から決まる（要件2.9） |
| `currentMode` | `'random' \| 'weak' \| 'exam-mode' \| null` | 実行中の Mode |
| `currentLevel` | `'basic' \| 'exam' \| null` | 実行中セッションの Level |
| `currentQuestions` | `QuestionSetItem[]` | Question_Set |
| `currentIndex` | number | 0始まりの現在位置 |
| `correctCount` | number | セッション正解数 |
| `categoryResults` | `{ [category]: { total, correct } }` | カテゴリ別集計 |
| `answered` | boolean | 表示中 Question の解答済みフラグ |
| `randomModalLevel` | `'basic' \| 'exam'` | ランダムモードダイアログの対象 Level |

```js
type QuestionSetItem = {
  question: string, choices: string[], answer: number,  // 選択中 Level の投影
  id: number, category: string, explanation: string,
  shuffledChoices?: string[]  // showQuestion() が初回描画時に生成する並び替え後の選択肢。
                              // 生成時に answer も並び替え後の正解位置へ更新される
}
```

### localStorage スキーマ

| キー | 値 |
| --- | --- |
| `quiz_{appId}_stats` | `{ basic: { total, correct }, exam: { total, correct }, exams: number }` |
| `quiz_{appId}_weak_basic` | `number[]`（Level `basic` の誤答 `id`、登録順） |
| `quiz_{appId}_weak_exam` | `number[]`（Level `exam` の誤答 `id`、登録順） |

`appId` を名前空間に含めることで Dataset ごとの記録が独立する（要件8.11〜8.14 / 9.2）。保存値の妥当性検査は行わないため、解析不能な値や必須キーを欠く値は例外となり、初期化中であれば読み込み失敗の通知に合流する（要件8.15）。

## Correctness Properties

*プロパティとは、システムのすべての妥当な実行において成立すべき特性・振る舞いであり、システムが何をすべきかを形式的に述べたものである。プロパティは人間可読な仕様と機械検証可能な正しさの保証との橋渡しになる。*

Question_Set 生成・採点・集計・永続化は入出力が明確で、入力（問題データ、設定、解答列、保存状態）の変動が振る舞いに意味のある差を生むため、プロパティベーステストが有効である。

### Property 1: 実行時設定の適用とフォールバック

*For any* Config_File（各キーの存在・欠落および `theme` の一部色値のみの欠落の任意の組み合わせ）について、見出しとページタイトルは `title`（欠落時「問題集」）、副見出しは `subtitle`（欠落時は空文字、適用前は「読み込み中...」）と一致し、`theme` が存在する場合に限り検査・補完なしでカスタムプロパティが設定され、模擬試験説明文の出題数は `examDistribution` の総和（未定義・空は0）、Pass_Rate は `passRate`（欠落時60）と一致する。

**Validates: Requirements 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.9, 1.10, 4.5, 4.11, 9.1**

### Property 2: Question_Set 生成規則

*For any* Question_Bank・Exam_Distribution・苦手問題リスト・出題数選択の組み合わせ（1問以上生成できるもの）について、生成された Question_Set の `id` は重複せず、`random` では件数が `min(選択件数, Bank 件数)`（全問なら Bank 件数）、`exam-mode` ではカテゴリ別件数が `min(指定件数, 完全一致する在庫件数)` でその総和が総件数（`examQuestionCount` の値を変えても不変）、`weak` では `id` 集合が「リスト ∩ Bank」と一致してリスト自体が不変であり、各要素の問題文・正解位置は対象 Level（`exam-mode` は常に `exam`）の投影と一致し、選択肢は集合として定義と一致（生成時点では定義順で複製し、並び替えは出題時に行う）、解説は Level 共通値と一致する。再挑戦後も同一 Mode でこの規則が成立し、`random` の件数は `min(直前の出題総数, Bank 件数)`、Level は `random` が最後にダイアログを開いた Level、`exam-mode` が `exam`、`weak` が実行中 Level となる。

**Validates: Requirements 2.6, 3.2, 3.3, 3.5, 3.7, 4.1, 4.2, 4.3, 4.4, 4.6, 4.8, 4.9, 4.10, 5.7, 5.8, 5.9, 7.12, 7.13, 7.14, 9.3, 9.5, 9.6**

### Property 3: セッション初期化と各問の描画

*For any* 1問以上の Question_Set について、開始直後は進捗が「1 / 出題総数」でセッション正解数とカテゴリ別正解数が0であり、各問の描画時点で進捗が「現在位置(1始まり) / 出題総数」、カテゴリ表示が当該 `category`、問題文が改行を保持した原文、選択肢は並び替え後の順で「位置(1始まり)」「. 」「選択肢文字列」を連結した全件（並び替え後の集合は元の `choices` と一致し、`answer` が指す選択肢文字列は並び替え前後で同一）で、解答状態は未解答かつ解説と次操作は非表示であり、同一問題を再描画しても並び順と正解位置は変わらず、セッション進行中に苦手リストが変化しても要素列と出題総数は開始時の値から変わらない。

**Validates: Requirements 3.6, 5.11, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7**

### Property 4: 採点の判定・表示・冪等性

*For any* 未解答 Question と任意の選択位置について、正誤は「選択位置 == 並び替え後の `answer`」と一致し、`answer` の選択肢は正解として、誤答時のみ選択位置の選択肢は誤答として識別できる表示になり、全選択肢が選択不可となって共通解説が表示され、次操作ラベルは現在位置が出題総数未満なら「次の問題」、等しいなら「結果を見る」となる。採点後の任意回数・任意位置の追加選択は、表示・セッション集計・保存データを最初の採点直後から変化させない。

**Validates: Requirements 6.8, 6.9, 6.10, 6.11, 6.12, 6.13, 6.14**

### Property 5: 苦手問題リストの更新規則

*For any* Level と、任意の Mode・任意の正誤から成る解答列について、当該 Level の苦手問題リストは「誤答 `id` を未登録時のみ末尾追加」「`weak` モードの正解 `id` を削除（残る `id` の相対順序を保持）」「`weak` 以外の正解では変更しない」を適用した結果と一致し、同一 `id` を2件以上含まない。加えて `weak` モードの正解時は対象 `id` が未登録でも書き込みが発生し、`weak` 以外の正解時は読み書きが一切発生しない。

**Validates: Requirements 5.1, 5.2, 5.3, 5.4**

### Property 6: 学習記録の加算

*For any* Level と任意の解答列、および任意回数の模擬試験完走について、保存された総解答数の増分は解答回数、正解数の増分は正解回数、模擬試験回数の増分は結果画面が表示された模擬試験セッション数と一致し、セッションを途中終了した場合も採点済み分の増分が保持される。

**Validates: Requirements 4.7, 6.15, 8.1**

### Property 7: 永続化のラウンドトリップ・既定値・独立性

*For any* `appId`・Level・学習記録の値・`id` 配列の組み合わせについて、保存後の読み出しは同一の総解答数・正解数・模擬試験回数と同一の `id` 集合を復元し、使用キーは `quiz_{appId}_stats` / `_weak_basic` / `_weak_exam` の3種のみで、キー未存在時は既定値（0および空配列）を返してキーを作成せず、ホーム画面の表示値は保存値と一致し正解率は総解答数0で「-%」・1以上で四捨五入した0〜100の整数＋「%」となり、ある (appId, Level) への操作は他の (appId, Level) の保存値を変化させず、リセット承認時は当該 `appId` の3キーのみを削除して表示値を0/「-%」へ更新し、取消時はキーと表示値を変化させない。

**Validates: Requirements 1.11, 1.12, 5.5, 5.12, 8.2, 8.3, 8.4, 8.5, 8.6, 8.8, 8.9, 8.10, 8.11, 8.12, 8.13, 8.14, 9.2**

### Property 8: 結果画面のスコアとカテゴリ別集計

*For any* Question_Set・解答列・Pass_Rate について、表示される正解数と出題総数は実測値と一致し、正解率は四捨五入した0〜100の整数、合格ライン達成の表示は「正解率 ≥ Pass_Rate」が真の場合に限り行われ、カテゴリ別結果は登録カテゴリごとに1件・順序は Mode により決まり（`random` / `weak` は初出順、`exam-mode` は `examDistribution` の定義順で在庫0を含む）、各行の正解数・出題数は実測値と一致してその合計が全体値と一致し、バー長は達成率（出題数0は0%）、色は「達成率 ≥ Pass_Rate」で切り替わる。

**Validates: Requirements 4.13, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11**

### Property 9: 画面遷移とタブ操作の排他性

*For any* 操作列（タブ選択、次の問題、戻る、最終問題での結果表示、ホームに戻る）について、各操作後に表示状態の画面はホーム・出題・結果のうちちょうど1つであり、タブ選択では選択状態のタブと表示中のモード一覧がそれぞれちょうど1つで対象 Level に対応し、ホーム画面が維持されて Question_Set・学習記録・苦手リストが変化せず、以降のセッションの Level はタブ状態ではなく開始操作の引数から決まり、「次の問題」では現在位置が1つ進んでスクロール位置が最上部へ戻り、戻る操作と「ホームに戻る」はホーム画面のみを表示して記録表示を保存値で更新しスクロール位置を最上部へ戻す。

**Validates: Requirements 2.1, 2.2, 2.3, 2.7, 2.8, 2.9, 6.13, 6.14, 7.1, 7.16**

## Error Handling

現行実装のコード上の検出箇所と振る舞いの対応。

| 事象 | 検出箇所 | 振る舞い | 要件 |
| --- | --- | --- | --- |
| 2ファイルの取得失敗・JSON 解析失敗 | `init()` の `try/catch` | `console.error` と `alert` による通知のみ。`allQuestions` は空、実行時設定の適用と記録表示の更新を行わない（副見出しは「読み込み中...」のまま） | 1.8, 1.13, 10.10 |
| 保存済み学習記録が不正（解析不能・キー欠落） | `getStats()`（検査なし） | 例外となり `init()` の `catch` に合流。既定値へのフォールバックは行わない | 8.15 |
| **Question_Set が0件のまま出題開始** | **検査箇所なし** | **`showQuestion()` で `currentQuestions[0]` を参照して例外。出題画面が表示されたまま描画が中断し、通知もホーム復帰も行わない** | **1.14, 3.8, 4.12, 5.10** |
| `theme` 未指定 | `applyConfig()` の条件分岐 | カスタムプロパティを設定せず CSS 既定配色を使用 | 1.4 |
| `theme` の一部色値が欠落 | 検査箇所なし | `undefined` を含む値を設定。検査・補完しない | 1.5 |
| カテゴリの在庫が指定件数未満（0件含む） | `startExamMode()` の `Math.min` | 在庫分のみ抽出して他カテゴリを継続。在庫0も `0/0` として集計に登録 | 4.6, 4.13, 9.6 |
| 苦手リストが0件 | `startWeakMode()` の先頭チェック | `alert` で通知し、生成せず現在の画面を維持 | 5.6, 7.15 |
| 苦手リストの `id` が Question_Bank に無い | `find` → `filter(q => q !== null)` | 当該 `id` を除外。リスト側は保持。全件除外なら停止経路へ | 5.8, 5.9, 5.10 |
| 出題数選択が Bank 件数を超える | `slice` の自然な挙動 | 利用可能分のみを出題総数として使用 | 3.7 |
| カテゴリ出題数0での達成率計算 | `showResult()` の三項演算 | ゼロ除算を避けて0% | 7.11 |
| 解答済み問題への再選択 | `selectAnswer()` の `answered` ガード | 何もせず即 return | 6.10 |

`file://` で開いた場合は `fetch` が CORS 制約で失敗するブラウザがあり、その場合も上表1行目の失敗パスに入る（ローカル HTTP サーバー経由での起動が前提）。

### 既知の欠陥（ベースラインの事実）

- Question_Set が0件のまま出題を開始すると停止する（要件1.14）
- `theme` の色値の存在・妥当性を検査しない（要件1.5）
- `examQuestionCount` は出題数決定に使われない（要件4.4）
- 模擬試験は再挑戦ごとに受験回数が加算される（要件4.7）
- `switchTab()` が暗黙のグローバル `event` に依存する（要件2.3）
- `currentTab` は書き込み専用で参照箇所がない（要件2.9）

## Testing Strategy

### 検証方針

現時点でリポジトリにテストコードとパッケージ定義は存在しない。テストを追加する場合は、配布物が `index.html` / `config.json` / `questions.json` の3ファイルのみという要件10.1 を満たすため、テストコードを配布対象外の位置に置き、明示的なマニフェストで配布物を定義する。

`index.html` はインラインスクリプトの単一 HTML であり、トップレベルの `let` 変数は外部から参照できない。したがって入力の注入は `fetch` と `localStorage` の差し替え、出力の観測は DOM の読み取りに限られる。テスト実行環境（ランナー、DOM 実装、プロパティベーステスト用ライブラリ）の選定は未決であり、実装着手時に決める。プロパティベーステストは既存ライブラリを用い、自作しない。

### プロパティベーステスト

- Correctness Properties の各プロパティを1本のプロパティテストとして実装する（合計9本）
- 各テストは最低100回の試行で実行する
- 各テストの冒頭に対応プロパティを示すコメントを付ける
  - 形式: `// Feature: quiz-app-platform, Property {番号}: {プロパティ本文}`
- 生成器で必ずカバーするエッジケース
  - `config`: 各キーの欠落、`theme` の一部色値のみ欠落、`examDistribution` が空
  - `Question_Bank`: 出題数選択（10/20/30）未満の件数、在庫0・在庫不足カテゴリ、Exam_Distribution に無いカテゴリ、大文字小文字・空白・全角半角のみ異なる近傍カテゴリ名
  - 問題文: `\n` を含む文字列、空文字、記号・非 ASCII
  - 苦手リスト: 空、Bank に存在しない `id` の混在、同一 `id` の反復誤答
  - 解答列: 全問正解、全問誤答、混在、採点後の再選択
  - `appId`: 1文字だけ異なるペア、他 `appId` のデータ併存
  - 除外: Question_Set が0件になる組み合わせ（要件1.14 の停止経路）はプロパティの前提を満たさないため単体テストで扱う
  - 除外: カテゴリ名の `__proto__` / `constructor` と HTML 特殊文字（要件9.7 / 9.8 のデータ制約）

### 単体・データ・スモークテスト

| 対象 | 検証内容 | 要件 |
| --- | --- | --- |
| 読み込み順序 | `fetch` が `config.json` → `questions.json` の順で呼ばれ、両方成功時のみ初期化完了 | 1.1 |
| 読み込み失敗 | fetch 拒否・不正 JSON で通知が行われ、`allQuestions` が空、見出しが初期値のまま | 1.8, 1.13 |
| 保存記録の破損 | 解析不能・キー欠落の `stats` で読み込み失敗の通知に合流する | 8.15 |
| 空 Question_Set での停止 | Bank 0件 / `examDistribution` 空 / 苦手 `id` 全件不在で描画が中断し、通知もホーム復帰も発生しない | 1.14, 3.8, 4.12, 5.10 |
| モード一覧の構成 | 起動直後は `basic` 選択、`basic` は2件、`exam` は模擬試験・ランダム・苦手克服の順 | 2.1, 2.4, 2.5 |
| 出題数ダイアログ | 10/20/30/全問＋キャンセルのみを表示し対象 Level を保持。キャンセルで Question_Set と保存データが不変 | 3.1, 3.4 |
| 苦手0件での開始・再挑戦 | 通知のみで画面遷移せず、リストも不変 | 5.6, 7.15 |
| リセットの確認 | 確認が提示され、応答前に削除が発生しない | 8.7 |
| データセット検証 | 同梱 `questions.json` の必須キー・4択・`answer` 範囲・`id` 連番・`category` の完全一致・禁止文字列を検証 | 9.4, 9.7, 9.8 |
| 静的性質 | 外部 `src`/`href`/`@import` が無くアプリの `fetch` 先が2ファイルのみ、Service Worker とキャッシュマニフェストの参照が無い、`.container` の `max-width: 600px` / `margin: 0 auto` / `padding: 16px`、`meta viewport` の `user-scalable=no` と `-webkit-text-size-adjust: 100%` | 10.1, 10.3, 10.4, 10.8 |
| 表示・性能・オフライン | 幅320/375/768/1280px の横スクロール0、採点・解説の描画100ms以内、240問での起動1000ms以内、外部ネットワーク遮断時の全機能、取得不能オリジンでの失敗通知を実ブラウザで確認 | 10.2, 10.5, 10.6, 10.7, 10.9, 10.10 |
