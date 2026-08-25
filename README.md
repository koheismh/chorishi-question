# クイズアプリ（マルチデータセット対応）

科目別の問題データを差し替えるだけで、様々な資格試験・学習用クイズとして利用できる Web アプリケーションです。

## プロジェクト構成

```
project/
├── index.html              ← HTML構造（変更不要）
├── style.css               ← 外部CSS（変更不要）
├── app.js                  ← アプリロジック（変更不要）
├── datasets/               ← データセットフォルダ
│   ├── datasets.json       ← アクティブ科目の指定（リリース時に編集）
│   ├── chorishi/           ← 調理師試験
│   │   ├── config.json
│   │   └── questions.json
│   └── az900/              ← AZ-900
│       ├── config.json
│       └── questions.json
├── tests/                  ← テスト（リリースには不要）
├── package.json
└── vitest.config.js
```

## リリース方法

### リリースに必要なファイル

Web サーバーやホスティングサービスにデプロイするファイルは以下の **4種類** のみです。

| ファイル | 説明 |
|---------|------|
| `index.html` | アプリ本体の HTML |
| `style.css` | スタイルシート |
| `app.js` | アプリケーションロジック |
| `datasets/` フォルダ一式 | 問題データとアクティブ科目の定義 |

`node_modules/`、`tests/`、`package.json`、`vitest.config.js`、`.kiro/` などの開発用ファイルはデプロイ不要です。

### 科目を切り替えてリリースする

`datasets/datasets.json` の `active` フィールドを、使用したいサブディレクトリ名に変更するだけです。

```json
{
  "active": "az900"
}
```

`index.html`・`style.css`・`app.js` の変更は一切不要です。

### デプロイ例

静的ファイルをホスティングできるサービスであればどこでも動作します。

```
デプロイ先/
├── index.html
├── style.css
├── app.js
└── datasets/
    ├── datasets.json
    └── az900/
        ├── config.json
        └── questions.json
```

> **注意**: 全データセットをデプロイする必要はありません。リリース対象の科目サブディレクトリと `datasets.json` だけあれば動きます。

---

## 新しい問題（データセット）の作り方

### 手順

1. 対象試験の公式情報から **総問題数・科目別出題数・合格基準** を確認する
2. `datasets/` 内に新しいサブディレクトリを作成する（命名規則: 半角英小文字・数字・ハイフンのみ、1〜64文字）
3. `config.json` を作成する
4. `questions.json` を作成する
5. `datasets/datasets.json` の `active` を新しいサブディレクトリ名に変更して動作確認する

### config.json の書き方

```json
{
  "appId": "my-exam",
  "title": "○○試験 模擬問題",
  "subtitle": "合格に向けて頑張りましょう！",
  "passRate": 70,
  "examQuestionCount": 50,
  "examDistribution": {
    "科目A": 20,
    "科目B": 15,
    "科目C": 15
  },
  "theme": {
    "gradientFrom": "#667eea",
    "gradientTo": "#764ba2",
    "shadow": "rgba(102, 126, 234, 0.3)"
  }
}
```

| フィールド | 説明 |
|-----------|------|
| `appId` | 一意の識別子。LocalStorage のキーに使われるため他のデータセットと重複させない。一度公開したら変更しない |
| `title` | ヘッダーとページタイトルに表示される科目名 |
| `subtitle` | サブタイトル（1行に収まる長さ） |
| `passRate` | 合格基準の正解率（0〜100の整数） |
| `examQuestionCount` | `examDistribution` の合計と必ず一致させる |
| `examDistribution` | 科目別の出題数。キー名は `questions.json` の `category` と完全一致させる |
| `theme` | 配色。`gradientFrom` は白文字が読める濃さにする |

### questions.json の書き方

```json
[
  {
    "id": 1,
    "category": "科目A",
    "basic": {
      "question": "○○とは何か。",
      "choices": ["選択肢A", "選択肢B", "選択肢C", "選択肢D"],
      "answer": 0
    },
    "exam": {
      "question": "○○に関する記述として、正しいものを一つ選べ。",
      "choices": [
        "正しい記述文",
        "もっともらしい誤りの記述文",
        "もっともらしい誤りの記述文",
        "もっともらしい誤りの記述文"
      ],
      "answer": 0
    },
    "explanation": "正解の理由と、紛らわしい選択肢が誤りである理由を1〜3文で説明する。"
  }
]
```

#### 構造ルール

- 1問に `id`・`category`・`basic`・`exam`・`explanation` の5キーが必須
- `id` は 1 から始まる連番（重複禁止、既存 ID は変更禁止）
- `category` は `config.json` の `examDistribution` のキーと完全一致
- `choices` は必ず **4択**
- `answer` は `choices` の 0 始まりインデックス（0〜3）
- `answer` の値が 0/1/2/3 に偏らないよう分散させる

#### 基礎編（basic）

- 1問1論点、短い問題文
- 選択肢は単語・短い語句
- 組合せ問題・否定形・長文選択肢は使わない

#### テスト対策編（exam）

- 実試験の形式に近い文体で出題
- 選択肢は完全な文（述語まで書く）
- 否定形（「誤っているものはどれか」等）も可

#### 解説（explanation）

- basic / exam 共通で表示されるため、どちらから解いても成立する内容にする
- 選択肢番号への言及禁止（両バージョンで番号が異なるため）

### カテゴリごとの問題数

各カテゴリの問題数は `examDistribution` の指定数以上にする（推奨: 4倍）。指定数を下回ると模擬試験モードで問題が不足します。

### 投入前チェックリスト

- [ ] `examQuestionCount` と `examDistribution` の合計が一致している
- [ ] `questions.json` の全 `category` が `examDistribution` のキーに完全一致
- [ ] 各カテゴリの問題数が `examDistribution` の指定数以上
- [ ] `id` が 1 から連番・重複なし
- [ ] 全問題の `choices` が 4 件、`answer` が 0〜3
- [ ] `answer` の値が偏っていない
- [ ] JSON として妥当（末尾カンマなし、UTF-8）

---

## 開発

### テスト実行

```bash
npm install
npm test
```

Vitest + fast-check によるプロパティベーステストとユニットテストで構成されています（12ファイル・109テスト）。

### テストの種類

| ファイル | 内容 |
|---------|------|
| `setup.test.js` | テスト環境の確認 |
| `smoke-file-structure.test.js` | ファイル分離の正しさ検証 |
| `property-1〜8` | プロパティベーステスト（バリデーション・パス生成・エラー処理等） |
| `unit-data-loading.test.js` | データ読み込み3段階fetchのユニットテスト |
| `unit-localstorage.test.js` | LocalStorage 分離のユニットテスト |
