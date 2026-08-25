# Design Document: quiz-multi-dataset

## Overview

本設計は、単一HTMLファイルに全てのCSS・JavaScriptがインライン記述されている現在のクイズアプリを、関心の分離に基づいたマルチファイル構成にリファクタリングするものである。さらに、科目別データセットを統一フォルダ構成で管理し、定義ファイル1箇所の変更のみでアクティブな科目を切り替え可能にする。

### 主要な設計目標

1. **CSS/JSの外部ファイル分離**: スタイルとロジックをそれぞれ `style.css`、`app.js` として独立させ、保守性を向上
2. **データセットフォルダ構成**: `datasets/` 配下に科目別サブディレクトリを設け、`datasets.json` で起動時に読み込む科目を指定
3. **学習記録の独立性**: `appId` ベースの LocalStorage キーにより、科目切り替え時も過去の学習記録を保持
4. **堅牢なエラーハンドリング**: データセット設定のミスを検知し、管理者に対して分かりやすいエラーメッセージを表示

### 設計方針

- 既存の動作を100%維持する（視覚的同一性・操作性・学習記録の互換性）
- App_Shell（index.html）はデータセットに依存しない共通構造とする
- Script_Module（app.js）は起動時に `datasets/datasets.json` → `datasets/{active}/config.json` → `datasets/{active}/questions.json` の3段階でデータを取得する
- 全ての関数はグローバルスコープで公開し、HTML内の `onclick` 属性との互換性を維持

## Architecture

### システム構成図

```mermaid
graph TD
    subgraph ブラウザ
        A[App_Shell<br>index.html] -->|link| B[Style_Sheet<br>style.css]
        A -->|script| C[Script_Module<br>app.js]
        C -->|fetch| D[Dataset_Definition<br>datasets/datasets.json]
        D -->|active指定| E[config.json<br>datasets/{active}/config.json]
        D -->|active指定| F[questions.json<br>datasets/{active}/questions.json]
        C -->|read/write| G[LocalStorage<br>quiz_{appId}_*]
    end
```

### データ読み込みフロー

```mermaid
sequenceDiagram
    participant Browser as ブラウザ
    participant AppShell as App_Shell
    participant Script as Script_Module
    participant DS as datasets/datasets.json
    participant Config as datasets/{active}/config.json
    participant Questions as datasets/{active}/questions.json
    participant LS as LocalStorage

    Browser->>AppShell: ページ読み込み
    AppShell->>Script: app.js実行
    Script->>DS: fetch(datasets/datasets.json)
    alt 取得成功
        DS-->>Script: {active: "chorishi"}
        Script->>Script: activeフィールド検証
        Script->>Config: fetch(datasets/chorishi/config.json)
        Config-->>Script: CONFIG オブジェクト
        Script->>Questions: fetch(datasets/chorishi/questions.json)
        Questions-->>Script: 問題配列
        Script->>Script: applyConfig()
        Script->>LS: 学習記録読み込み（quiz_chorishi_*）
        Script->>AppShell: UI更新
    else エラー発生
        Script->>AppShell: エラーメッセージ表示
        Script->>Script: クイズ機能を無効化
    end
```

### ファイル構成

```
project/
├── index.html              ← App_Shell（HTML構造 + link/scriptタグのみ）
├── style.css               ← Style_Sheet（全CSSルール）
├── app.js                  ← Script_Module（全JavaScriptロジック）
└── datasets/               ← Datasets_Folder
    ├── datasets.json       ← Dataset_Definition（active科目の指定）
    ├── chorishi/           ← 調理師試験データセット
    │   ├── config.json     ← 科目メタ情報
    │   └── questions.json  ← 問題データ
    └── az900/              ← AZ-900データセット
        ├── config.json
        └── questions.json
```

## Components and Interfaces

### 1. App_Shell（index.html）

**責務**: HTML構造の定義、外部リソースの読み込み指定

```html
<!-- head内 -->
<link rel="stylesheet" href="style.css">

<!-- body末尾 -->
<script src="app.js"></script>
```

- `<style>` 要素を含まない（CSS カスタムプロパティの動的設定は Script_Module が行う）
- `<script>` インライン要素を含まない
- `onclick` 属性は既存のまま維持（グローバル関数を参照）

### 2. Style_Sheet（style.css）

**責務**: アプリの全ビジュアルスタイルの定義

- 現在の `<style>` タグ内の全CSSルール（約200行）を過不足なく移植
- CSS カスタムプロパティのフォールバック値を維持（`var(--theme-gradient, linear-gradient(...))`）
- 追加・削除・変更なし（視覚的同一性を保証）

### 3. Script_Module（app.js）

**責務**: アプリケーションロジック全体

#### 公開インターフェース（グローバル関数）

| 関数名 | 説明 |
|--------|------|
| `switchTab(tab)` | タブ切り替え（'basic' / 'exam'） |
| `showRandomModal(level)` | ランダムモード問題数選択モーダルの表示 |
| `closeModal()` | モーダルを閉じる |
| `startRandomMode(count)` | ランダムモード開始 |
| `startWeakMode(level)` | 苦手克服モード開始 |
| `startExamMode()` | 模擬試験モード開始 |
| `goHome()` | ホーム画面に戻る |
| `retryMode()` | 現在のモードを再実行 |
| `nextQuestion()` | 次の問題に進む |
| `resetStats()` | 学習記録のリセット |

#### 内部モジュール構成

```javascript
// === データ読み込み ===
async function init() { ... }           // 起動処理（3段階fetch）
function applyConfig() { ... }          // 設定の画面反映

// === LocalStorage管理 ===
function storageKey(suffix) { ... }     // appIdベースのキー生成
function getStats() { ... }
function saveStats(stats) { ... }
function getWeakQuestions(level) { ... }
function saveWeakQuestions(level, weak) { ... }
function addWeakQuestion(level, questionId) { ... }
function removeWeakQuestion(level, questionId) { ... }

// === エラーハンドリング ===
function showError(message) { ... }     // エラーメッセージのUI表示
function disableQuiz() { ... }          // クイズ機能の無効化

// === 表示更新 ===
function updateStatsDisplay() { ... }
function updateWeakCounts() { ... }

// === モード開始・問題表示・結果 ===
// （既存ロジックをそのまま移植）

// === ユーティリティ ===
function shuffle(array) { ... }

// === バリデーション ===
function validateActiveField(value) { ... }  // activeフィールドの検証
function validateSubdirectoryName(name) { ... }  // サブディレクトリ名の検証
```

### 4. Dataset_Definition（datasets/datasets.json）

**責務**: アクティブな科目の指定

```typescript
interface DatasetDefinition {
  active: string;  // サブディレクトリ名（半角英小文字・数字・ハイフン、1〜64文字）
}
```

### 5. Dataset（datasets/{name}/config.json + questions.json）

**責務**: 科目別のメタ情報と問題データの提供

config.json と questions.json の構造は既存のものと同一（変更なし）。

## Data Models

### Dataset_Definition スキーマ

```json
{
  "active": "string（半角英小文字・数字・ハイフンのみ、1〜64文字）"
}
```

**検証ルール:**
- `active` フィールドが存在すること
- 値が空文字・null でないこと
- 値が正規表現 `/^[a-z0-9\-]{1,64}$/` に一致すること

### config.json スキーマ（既存維持）

```json
{
  "appId": "string（半角英小文字・数字・ハイフン）",
  "title": "string",
  "subtitle": "string",
  "passRate": "number（0〜100）",
  "examQuestionCount": "number",
  "examDistribution": {
    "[カテゴリ名]": "number（出題数）"
  },
  "theme": {
    "gradientFrom": "string（CSS色値）",
    "gradientTo": "string（CSS色値）",
    "shadow": "string（CSS色値）"
  }
}
```

### LocalStorage キー構成

| キー | 値の形式 | 説明 |
|------|----------|------|
| `quiz_{appId}_stats` | JSON | 学習統計（基礎/テスト別の総解答数・正解数、模擬試験回数） |
| `quiz_{appId}_weak_basic` | JSON配列 | 基礎編の苦手問題IDリスト |
| `quiz_{appId}_weak_exam` | JSON配列 | テスト対策編の苦手問題IDリスト |

**キー生成ロジック:**
```javascript
function storageKey(suffix) {
  return `quiz_${CONFIG.appId}_${suffix}`;
}
```

### Stats オブジェクト構造

```json
{
  "basic": { "total": 0, "correct": 0 },
  "exam": { "total": 0, "correct": 0 },
  "exams": 0
}
```

### エラー状態管理

```javascript
// エラー発生時、#app-subtitle 領域にエラーメッセージを表示し、
// モード選択ボタンを disabled にしてクイズ開始を防止する
let appError = false;  // エラーフラグ
```



## Correctness Properties

*プロパティとは、システムの全ての有効な実行に対して真であるべき特性や振る舞いのことである。つまり、システムが何をすべきかについての形式的な記述である。プロパティは人間が読める仕様と機械が検証可能な正しさの保証をつなぐ橋渡しの役割を果たす。*

### Property 1: サブディレクトリ名バリデーションの正確性

*任意の* 文字列に対して、バリデーション関数 `validateSubdirectoryName(name)` の結果は、正規表現 `/^[a-z0-9\-]{1,64}$/` による一致判定と等しくなければならない。有効な名前は受け入れ、無効な名前（大文字、記号、空文字、65文字以上）は拒否すること。

**Validates: Requirements 3.3, 3.5**

### Property 2: データセットファイルパス生成の正確性

*任意の* 有効なサブディレクトリ名（Property 1 のバリデーションを通過する文字列）に対して、生成されるfetchパスは `datasets/{name}/config.json` と `datasets/{name}/questions.json` の形式でなければならない。

**Validates: Requirements 4.2**

### Property 3: activeフィールドバリデーションとエラー検出

*任意の* JSON オブジェクトに対して、`active` フィールドが存在しない、空文字、null、または命名規則に違反する値の場合、バリデーション関数はエラーを返し、エラーメッセージに「アクティブなデータセットが未指定」の旨が含まれなければならない。

**Validates: Requirements 4.5, 6.3**

### Property 4: LocalStorageキー生成フォーマット

*任意の* 有効な appId 文字列と任意の suffix（'stats'、'weak_basic'、'weak_exam'）に対して、`storageKey(suffix)` は `quiz_{appId}_{suffix}` の形式の文字列を返さなければならない。

**Validates: Requirements 5.1**

### Property 5: 学習記録のラウンドトリップ保持

*任意の* 有効な学習記録データ（stats オブジェクト）と *任意の* 2つの異なる appId に対して、一方のappIdで学習記録を保存し、他方のappIdに切り替えた後、元のappIdに戻った場合、保存時と同一の学習記録が復元されなければならない。

**Validates: Requirements 5.2, 5.3**

### Property 6: ファイル取得失敗時のエラーメッセージにパスを含む

*任意の* 有効なサブディレクトリ名に対して、config.json または questions.json の取得が失敗した場合、生成されるエラーメッセージは失敗したファイルの完全パス（`datasets/{name}/config.json` または `datasets/{name}/questions.json`）を含まなければならない。

**Validates: Requirements 6.2**

### Property 7: JSON解析エラー時のエラーメッセージにファイル名を含む

*任意の* ファイル名と *任意の* 無効なJSON文字列に対して、JSON解析エラーが発生した場合、生成されるエラーメッセージは該当ファイル名と「JSON解析エラー」の旨を含まなければならない。

**Validates: Requirements 6.4**

### Property 8: エラー状態でのクイズ機能無効化

*任意の* エラー状態がセットされている場合、モード開始関数（startRandomMode、startWeakMode、startExamMode）が呼び出されても、クイズ画面への遷移が発生せず、ホーム画面が維持されなければならない。

**Validates: Requirements 6.5**

## Error Handling

### エラー検出の階層

アプリ起動時の3段階fetch処理において、以下の順序でエラーを検出・表示する：

```mermaid
flowchart TD
    A[起動: init] --> B{datasets.json取得}
    B -->|HTTPエラー/ネットワークエラー| E1[エラー: 定義ファイル取得失敗]
    B -->|成功| C{JSON解析}
    C -->|解析エラー| E2[エラー: datasets.json JSON解析エラー]
    C -->|成功| D{activeフィールド検証}
    D -->|未定義/空文字/null| E3[エラー: アクティブデータセット未指定]
    D -->|命名規則違反| E3
    D -->|有効| F{config.json取得}
    F -->|HTTPエラー| E4[エラー: datasets/{active}/config.json 取得失敗]
    F -->|成功| G{config.json JSON解析}
    G -->|解析エラー| E5[エラー: config.json JSON解析エラー]
    G -->|成功| H{questions.json取得}
    H -->|HTTPエラー| E6[エラー: datasets/{active}/questions.json 取得失敗]
    H -->|成功| I{questions.json JSON解析}
    I -->|解析エラー| E7[エラー: questions.json JSON解析エラー]
    I -->|成功| J[正常起動: applyConfig]
```

### エラー表示方式

```javascript
function showError(message) {
    // ヘッダーのサブタイトル領域にエラーメッセージを表示
    document.getElementById('app-subtitle').textContent = message;
    document.getElementById('app-subtitle').style.color = '#ff5252';
    // エラーフラグをセット
    appError = true;
    // クイズ機能を無効化
    disableQuiz();
}

function disableQuiz() {
    // モード選択ボタンを全て無効化
    document.querySelectorAll('.mode-btn').forEach(btn => {
        btn.disabled = true;
        btn.style.opacity = '0.5';
        btn.style.pointerEvents = 'none';
    });
}
```

### エラーメッセージ一覧

| 条件 | メッセージ例 |
|------|-------------|
| datasets.json 取得失敗 | `エラー: 定義ファイル（datasets/datasets.json）の取得に失敗しました` |
| datasets.json JSON解析失敗 | `エラー: datasets/datasets.json のJSON解析に失敗しました` |
| active未指定 | `エラー: アクティブなデータセットが指定されていません` |
| config.json 取得失敗 | `エラー: datasets/chorishi/config.json が取得できません` |
| questions.json 取得失敗 | `エラー: datasets/chorishi/questions.json が取得できません` |
| config.json JSON解析失敗 | `エラー: datasets/chorishi/config.json のJSON解析に失敗しました` |
| questions.json JSON解析失敗 | `エラー: datasets/chorishi/questions.json のJSON解析に失敗しました` |

### LocalStorage 利用不可時のフォールバック

```javascript
function isLocalStorageAvailable() {
    try {
        const testKey = '__ls_test__';
        localStorage.setItem(testKey, '1');
        localStorage.removeItem(testKey);
        return true;
    } catch (e) {
        console.warn('LocalStorageが利用できません。学習記録の保存・復元は無効です。');
        return false;
    }
}
```

LocalStorage が利用不可の場合：
- コンソールに警告メッセージを出力
- 学習記録の保存・読み込みをスキップ（デフォルト値を使用）
- クイズ機能自体は正常に動作（出題・回答・採点は影響なし）

## Testing Strategy

### テストフレームワーク

- **ユニットテスト・プロパティテスト**: Vitest + fast-check（property-based testing）
- **E2Eテスト**: 手動テスト（小規模プロジェクトのため）

### テスト種別と対象

#### プロパティベーステスト（fast-check）

各プロパティテストは最低100イテレーション実行する。

| Property | テスト対象関数 | 生成する入力 |
|----------|---------------|-------------|
| Property 1 | `validateSubdirectoryName()` | 任意の文字列（ASCII + Unicode） |
| Property 2 | パス生成ロジック | 有効なサブディレクトリ名 |
| Property 3 | `validateActiveField()` | 任意のJSONオブジェクト |
| Property 4 | `storageKey()` | 有効なappId + suffix |
| Property 5 | LocalStorage保存・復元 | 有効な学習記録 + 2つの異なるappId |
| Property 6 | エラーメッセージ生成 | 有効なサブディレクトリ名 |
| Property 7 | エラーメッセージ生成 | ファイル名 + 無効なJSON文字列 |
| Property 8 | モード開始関数の無効化 | エラー状態 + 各モード開始関数 |

**タグフォーマット**: `Feature: quiz-multi-dataset, Property {number}: {property_text}`

#### ユニットテスト（例ベース）

| 対象 | テスト内容 |
|------|-----------|
| CSS分離 | style.cssに元の全CSSルールが含まれること |
| JS分離 | app.jsに全グローバル関数が定義されていること |
| データ読み込み | 正常系: datasets.json → config.json → questions.json の読み込みフロー |
| エラーハンドリング | 各エラー条件で適切なメッセージが表示されること |
| LocalStorage | appIdベースのキーで正しく保存・読み込みできること |

#### スモークテスト

| 対象 | テスト内容 |
|------|-----------|
| ファイル構成 | datasets/ ディレクトリと必要なファイルが存在すること |
| HTML構造 | index.htmlに link/script タグが正しく配置されていること |
| HTML構造 | index.htmlに style/script インライン要素がないこと |

### テスト用ヘルパー

```javascript
// テスト用のLocalStorageモック
class MockLocalStorage {
    constructor() { this.store = {}; }
    getItem(key) { return this.store[key] || null; }
    setItem(key, value) { this.store[key] = String(value); }
    removeItem(key) { delete this.store[key]; }
    clear() { this.store = {}; }
}

// テスト用のfetchモック
function createMockFetch(responses) {
    return (url) => {
        const response = responses[url];
        if (!response) return Promise.reject(new Error('Network error'));
        if (response.error) return Promise.resolve({ ok: false, status: response.status });
        return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(response.data)
        });
    };
}
```

### テスト実行方法

```bash
# ユニットテスト + プロパティテスト実行
npx vitest --run

# 特定のプロパティテストのみ
npx vitest --run --grep "Property"
```
