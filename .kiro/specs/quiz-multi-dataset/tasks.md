# Implementation Plan: quiz-multi-dataset

## Overview

単一HTMLファイル（インラインCSS/JS）構成のクイズアプリを、関心の分離に基づいたマルチファイル構成にリファクタリングする。CSS/JSを外部ファイル化し、datasets/ フォルダ配下で科目別データセットを管理する構成に移行する。Vitest + fast-check によるプロパティベーステストで正しさを検証する。

## Tasks

- [x] 1. プロジェクト基盤とテスト環境のセットアップ
  - [x] 1.1 テストフレームワークの初期化
    - package.json を作成し、vitest と fast-check を devDependencies に追加する
    - vitest.config.js を作成し、テスト環境を jsdom に設定する
    - テスト用ディレクトリ `tests/` を作成する
    - _Requirements: 2.1, 2.2_

  - [x] 1.2 データセットフォルダ構成の作成
    - `datasets/` ディレクトリを作成する
    - `datasets/datasets.json` を作成し、`{"active": "chorishi"}` を記述する
    - `datasets/chorishi/` サブディレクトリを作成する
    - 既存の `config.json` を `datasets/chorishi/config.json` に移動する
    - 既存の `questions.json` を `datasets/chorishi/questions.json` に移動する
    - `datasets/az900/` サブディレクトリを作成する
    - 既存の `az900/config.json` を `datasets/az900/config.json` に移動する
    - 既存の `az900/questions.json` を `datasets/az900/questions.json` に移動する
    - _Requirements: 3.1, 3.2, 3.6, 4.1_

- [x] 2. CSS外部ファイル分離
  - [x] 2.1 style.css の作成
    - index.html 内の `<style>` 要素に記述された全CSSルールを `style.css` にそのまま移植する
    - CSSカスタムプロパティのフォールバック値（`var(--theme-gradient, linear-gradient(...))` 等）を維持する
    - セレクタ、プロパティ、値に一切の変更・追加・削除をしない
    - _Requirements: 1.2, 1.4_

  - [x] 2.2 App_Shell から style タグを除去し link タグを追加
    - index.html の `<head>` 内に `<link rel="stylesheet" href="style.css">` を追加する
    - index.html から `<style>...</style>` 要素を削除する
    - _Requirements: 1.1, 1.3_

- [x] 3. JavaScript外部ファイル分離とデータ読み込みロジック実装
  - [x] 3.1 app.js の作成（基本構造・バリデーション関数）
    - 新規ファイル `app.js` を作成する
    - サブディレクトリ名バリデーション関数 `validateSubdirectoryName(name)` を実装する（正規表現: `/^[a-z0-9\-]{1,64}$/`）
    - activeフィールドバリデーション関数 `validateActiveField(obj)` を実装する
    - エラー表示関数 `showError(message)` を実装する（#app-subtitle にエラーメッセージ表示、文字色を #ff5252 に変更）
    - クイズ無効化関数 `disableQuiz()` を実装する（.mode-btn を全て disabled・opacity 0.5・pointerEvents none に設定）
    - LocalStorage利用可否判定関数 `isLocalStorageAvailable()` を実装する
    - エラーフラグ変数 `appError` を宣言する
    - _Requirements: 3.3, 3.5, 4.5, 6.1, 6.2, 6.3, 6.4, 6.5_

  - [x] 3.2 app.js のデータ読み込みフロー実装（3段階fetch）
    - `init()` 関数を実装する: datasets/datasets.json → datasets/{active}/config.json → datasets/{active}/questions.json の3段階fetch
    - 各fetch段階でHTTPエラー・JSON解析エラー・バリデーションエラーを個別にキャッチする
    - エラー発生時は `showError()` で該当ファイルパスを含むメッセージを表示し、後続の処理を中断する
    - 正常時は `applyConfig()` → `updateStatsDisplay()` → `updateWeakCounts()` を呼び出す
    - _Requirements: 4.2, 4.3, 6.1, 6.2, 6.3, 6.4_

  - [x] 3.3 app.js に既存ロジックを移植
    - index.html の `<script>` 内に記述されていた全変数宣言・関数定義を app.js に移植する
    - 全グローバル関数（switchTab, showRandomModal, closeModal, startRandomMode, startWeakMode, startExamMode, goHome, retryMode, nextQuestion, resetStats）をグローバルスコープで公開する
    - `storageKey(suffix)` 関数で `quiz_{CONFIG.appId}_{suffix}` 形式のキーを生成する
    - モード開始関数（startRandomMode, startWeakMode, startExamMode）の先頭で `appError` フラグを確認し、true の場合は即座に return する
    - 末尾で `init()` を呼び出す
    - _Requirements: 2.2, 2.4, 2.5, 5.1, 5.2, 5.3, 5.4_

  - [x] 3.4 App_Shell から script インラインを除去し外部スクリプトを読み込む
    - index.html の `<body>` 末尾に `<script src="app.js"></script>` を追加する
    - index.html からインラインの `<script>...</script>` 要素を削除する
    - onclick 属性はそのまま維持する
    - _Requirements: 2.1, 2.3_

- [x] 4. チェックポイント - 基本動作確認
  - 全ファイルの構成が正しいことを確認する
  - ブラウザで index.html を開き、datasets/chorishi のデータセットが正常に読み込まれることを確認する
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. プロパティベーステストの実装
  - [x] 5.1 Property 1: サブディレクトリ名バリデーションの正確性テスト
    - **Property 1: サブディレクトリ名バリデーションの正確性**
    - 任意の文字列に対して `validateSubdirectoryName()` の結果が `/^[a-z0-9\-]{1,64}$/` と等価であることを検証する
    - fast-check の `fc.string()` および `fc.stringOf(fc.constantFrom(...))` で有効・無効な入力を生成する
    - **Validates: Requirements 3.3, 3.5**

  - [x] 5.2 Property 2: データセットファイルパス生成の正確性テスト
    - **Property 2: データセットファイルパス生成の正確性**
    - 有効なサブディレクトリ名に対して、生成されるfetchパスが `datasets/{name}/config.json` と `datasets/{name}/questions.json` の形式であることを検証する
    - **Validates: Requirements 4.2**

  - [x] 5.3 Property 3: activeフィールドバリデーションとエラー検出テスト
    - **Property 3: activeフィールドバリデーションとエラー検出**
    - 任意のJSONオブジェクトに対し、active未定義・空文字・null・命名規則違反ならエラーを返すことを検証する
    - エラーメッセージに「アクティブなデータセットが未指定」の旨が含まれることを確認する
    - **Validates: Requirements 4.5, 6.3**

  - [x] 5.4 Property 4: LocalStorageキー生成フォーマットテスト
    - **Property 4: LocalStorageキー生成フォーマット**
    - 有効な appId と suffix に対して `storageKey()` が `quiz_{appId}_{suffix}` 形式を返すことを検証する
    - **Validates: Requirements 5.1**

  - [x] 5.5 Property 5: 学習記録のラウンドトリップ保持テスト
    - **Property 5: 学習記録のラウンドトリップ保持**
    - 2つの異なる appId で学習記録の保存・復元が独立していることを検証する
    - MockLocalStorage を使用する
    - **Validates: Requirements 5.2, 5.3**

  - [x] 5.6 Property 6: ファイル取得失敗時のエラーメッセージにパスを含むテスト
    - **Property 6: ファイル取得失敗時のエラーメッセージにパスを含む**
    - 有効なサブディレクトリ名に対して、生成されるエラーメッセージにファイルの完全パスが含まれることを検証する
    - **Validates: Requirements 6.2**

  - [x] 5.7 Property 7: JSON解析エラー時のエラーメッセージにファイル名を含むテスト
    - **Property 7: JSON解析エラー時のエラーメッセージにファイル名を含む**
    - 任意のファイル名と無効なJSON文字列に対して、エラーメッセージにファイル名と「JSON解析エラー」の旨が含まれることを検証する
    - **Validates: Requirements 6.4**

  - [x] 5.8 Property 8: エラー状態でのクイズ機能無効化テスト
    - **Property 8: エラー状態でのクイズ機能無効化**
    - エラー状態がセットされている場合、モード開始関数が呼び出されてもクイズ画面に遷移しないことを検証する
    - **Validates: Requirements 6.5**

- [x] 6. ユニットテストの実装
  - [x] 6.1 CSS分離とJS分離のスモークテスト
    - style.css に元の全CSSルールのキーセレクタが含まれることを確認する
    - app.js に全グローバル関数が定義されていることを確認する
    - index.html に `<style>` 要素・インライン `<script>` 要素が含まれないことを確認する
    - index.html に `<link rel="stylesheet" href="style.css">` と `<script src="app.js"></script>` が含まれることを確認する
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3_

  - [x] 6.2 データ読み込みフローのユニットテスト
    - 正常系: datasets.json → config.json → questions.json の3段階fetchが順に実行されることをモックで確認する
    - datasets.json 取得失敗時にエラーメッセージが表示されることを確認する
    - config.json 取得失敗時にパスを含むエラーメッセージが表示されることを確認する
    - questions.json 取得失敗時にパスを含むエラーメッセージが表示されることを確認する
    - _Requirements: 4.2, 6.1, 6.2_

  - [x] 6.3 LocalStorage分離のユニットテスト
    - appId が異なるデータセット間でLocalStorageキーが独立することを確認する
    - 学習記録（stats）の保存・読み込みが正しく動作することを確認する
    - 苦手問題リストの追加・削除が正しく動作することを確認する
    - _Requirements: 5.1, 5.2, 5.3_

- [x] 7. 最終チェックポイント - 全テスト実行
  - `npx vitest --run` で全テストが通ることを確認する
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- タスクに `*` が付いたものはオプションであり、スキップ可能です
- 各タスクは対応する要件番号を参照しており、トレーサビリティを確保しています
- チェックポイントで段階的に検証を行い、問題の早期発見を目指します
- プロパティテストは設計書の8つの正確性プロパティに対応しています
- ユニットテストは具体的なエッジケースと正常系を検証します
- 既存の onclick 属性との互換性を維持するため、全関数はグローバルスコープで公開します
- 旧ファイル（ルート直下の config.json, questions.json）は datasets/ への移動後に削除します

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "3.1"] },
    { "id": 2, "tasks": ["2.2", "3.2"] },
    { "id": 3, "tasks": ["3.3"] },
    { "id": 4, "tasks": ["3.4"] },
    { "id": 5, "tasks": ["5.1", "5.2", "5.3", "5.4", "5.6", "5.7"] },
    { "id": 6, "tasks": ["5.5", "5.8", "6.1"] },
    { "id": 7, "tasks": ["6.2", "6.3"] }
  ]
}
```
