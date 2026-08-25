# Requirements Document

## Introduction

現在のクイズアプリは `index.html` 内にCSS・JSがインラインで記述された単一ファイル構成であり、別科目のデータセット（config.json + questions.json）に差し替える際はファイルを手動で置き換える必要がある。本リファクタリングでは、CSS/JSを外部ファイルに分離し、専用のデータセットフォルダ配下に科目別サブディレクトリを設けて複数のデータセットを一元管理する構成に変更する。管理者はデータセットフォルダ直下の定義ファイルを1箇所変更するだけで、アプリが読み込む科目を切り替えてリリースできる。学習者（エンドユーザー）は従来通り1つの科目のみを利用する。

## Glossary

- **Quiz_App**: クイズ問題を出題・採点し学習記録を管理するWebアプリケーション
- **Dataset**: 1科目分のデータセット。config.json（科目メタ情報）と questions.json（問題データ）のペアで構成される
- **Datasets_Folder**: 全データセットを格納する親フォルダ。科目別サブディレクトリと定義ファイルを含む
- **Dataset_Definition**: Datasets_Folder 直下に配置される定義ファイル（JSON形式）。現在アクティブなデータセットのサブディレクトリ名を指定する
- **Active_Dataset**: Dataset_Definition で指定された、Quiz_Appが読み込むデータセット
- **App_Shell**: HTML構造を持つメインページ。外部CSS/JSを読み込み、データセットに依存しない共通部分を担う
- **Style_Sheet**: アプリの見た目を定義する外部CSSファイル
- **Script_Module**: アプリのロジックを定義する外部JavaScriptファイル
- **Manager**: アプリのデプロイとデータセット管理を行う管理者
- **Learner**: アプリを利用して学習するエンドユーザー
- **appId**: 各データセットの config.json 内で定義される一意の識別文字列。LocalStorageのキー分離に使用される

## File Structure

リファクタリング後のプロジェクト構成：

```
project/
├── index.html              ← App_Shell（HTML構造のみ）
├── style.css               ← Style_Sheet（外部CSS）
├── app.js                  ← Script_Module（外部JavaScript）
└── datasets/               ← Datasets_Folder
    ├── datasets.json       ← Dataset_Definition（アクティブ科目の指定）
    ├── chorishi/           ← 調理師試験データセット
    │   ├── config.json
    │   └── questions.json
    ├── az900/              ← AZ-900データセット
    │   ├── config.json
    │   └── questions.json
    └── {科目名}/            ← 追加する科目ごとにサブディレクトリを作成
        ├── config.json
        └── questions.json
```

- `index.html`、`style.css`、`app.js` は全サーバー共通で変更不要
- 管理者は `datasets/datasets.json` のアクティブ指定のみ変更してリリースする
- 新しい科目を追加する場合は `datasets/` 内にサブディレクトリを作成しJSONを配置する

## Requirements

### Requirement 1: CSS外部ファイル分離

**User Story:** As a Manager, I want CSSをindex.htmlから外部ファイルに分離したい, so that スタイルの管理・修正が容易になる

#### Acceptance Criteria

1. THE App_Shell SHALL `<link rel="stylesheet" href="style.css">` 要素を `<head>` 内に記述して外部の Style_Sheet を読み込む
2. THE Style_Sheet SHALL index.html の `<style>` 要素内に記述されていた全てのCSSルール（セレクタ、プロパティ、CSS カスタムプロパティのフォールバック値を含む）を過不足なく含む
3. THE App_Shell SHALL `<style>` 要素を含まない（インラインスタイル属性および `<script>` 内から動的に設定される CSS カスタムプロパティを除く）
4. WHEN Style_Sheet が読み込まれた場合, THE Quiz_App SHALL 全画面（ホーム画面、クイズ画面、結果画面、モーダル）においてレイアウト崩れ・要素の非表示・フォントサイズの変化がなく、リファクタリング前と視覚的に同一の状態で表示される
5. IF Style_Sheet の読み込みに失敗した場合, THEN THE App_Shell SHALL スタイルが適用されない状態でもHTMLコンテンツとインタラクション（ボタン押下・画面遷移）が機能する

### Requirement 2: JavaScript外部ファイル分離

**User Story:** As a Manager, I want JavaScriptをindex.htmlから外部ファイルに分離したい, so that ロジックの管理・修正が容易になる

#### Acceptance Criteria

1. THE App_Shell SHALL `<body>` 要素の末尾に単一の `<script src="app.js">` 要素を配置して Script_Module を読み込む
2. THE Script_Module SHALL index.html 内の `<script>` 要素に記述されていた全ての変数宣言、関数定義、および init() 呼び出しを含む
3. THE App_Shell SHALL インラインの `<script>` 要素を含まない
4. WHEN Script_Module が読み込まれた場合, THE Quiz_App SHALL リファクタリング前と同一の画面遷移、クイズ出題、回答判定、結果表示、およびLocalStorageへの学習記録保存が動作する
5. THE Script_Module SHALL HTML内の onclick 属性から呼び出される全ての関数（switchTab, showRandomModal, closeModal, startRandomMode, startWeakMode, startExamMode, goHome, retryMode, nextQuestion, resetStats）をグローバルスコープで公開する

### Requirement 3: データセットフォルダ構成

**User Story:** As a Manager, I want 複数科目のデータセットを専用フォルダ内の科目別サブディレクトリで管理したい, so that 科目の追加・削除・整理が容易になる

#### Acceptance Criteria

1. THE リポジトリ SHALL Datasets_Folder を持ち、その配下に科目別のサブディレクトリを格納する
2. THE 各科目サブディレクトリ SHALL config.json と questions.json のペアを含む
3. THE 各科目サブディレクトリ名 SHALL 半角英小文字・半角数字・ハイフンのみで構成され、1文字以上64文字以内とする
4. WHEN 新しい科目を追加する場合, THE Manager SHALL Datasets_Folder 内に命名規則に従った新しいサブディレクトリを作成し、config.json と questions.json を配置する
5. IF 命名規則に違反するサブディレクトリが Datasets_Folder 内に存在する場合, THEN THE Quiz_App SHALL そのサブディレクトリを有効な科目として認識しない
6. THE Datasets_Folder SHALL Dataset_Definition ファイルをサブディレクトリと同じ階層（Datasets_Folder 直下）に配置する

### Requirement 4: 定義ファイルによるデータセット切り替え

**User Story:** As a Manager, I want 定義ファイルの1箇所を変更するだけでアプリが読み込む科目を切り替えたい, so that 各サーバーへのリリース時にデータセットの差し替えが最小限の作業で済む

#### Acceptance Criteria

1. THE Dataset_Definition SHALL `active` という名前のフィールドを1つ持ち、その値として Active_Dataset のサブディレクトリ名（半角英小文字・数字・ハイフンのみ、1〜64文字）を格納する
2. WHEN Quiz_App が起動した場合, THE Quiz_App SHALL Dataset_Definition（datasets/datasets.json）を fetch で読み込み、`active` フィールドの値をサブディレクトリ名として `datasets/{active}/config.json` と `datasets/{active}/questions.json` を取得する
3. WHEN Manager が Dataset_Definition の `active` フィールドの値を別のサブディレクトリ名に変更した場合, THE Quiz_App SHALL 次回起動時に変更後のサブディレクトリからデータセットを読み込む
4. THE Manager SHALL Dataset_Definition の `active` フィールドの変更のみでリリース対象の科目を切り替えられる（App_Shell、Style_Sheet、Script_Module の変更は不要）
5. IF Dataset_Definition の `active` フィールドの値が空文字またはフィールド自体が存在しない場合, THEN THE Quiz_App SHALL アクティブなデータセットが未指定である旨のエラーメッセージを画面に表示し、クイズ機能を開始しない

### Requirement 5: データセット別の学習記録分離

**User Story:** As a Learner, I want 科目ごとに学習記録が独立して保存されること, so that 管理者がデータセットを切り替えても過去の学習記録が失われない

#### Acceptance Criteria

1. THE Quiz_App SHALL 各データセットの学習記録を appId に基づいた LocalStorage キー（`quiz_{appId}_stats`、`quiz_{appId}_weak_basic`、`quiz_{appId}_weak_exam`）で保存する
2. WHEN Manager が Active_Dataset を別の科目に切り替えた場合, THE Quiz_App SHALL 以前の科目の学習記録を LocalStorage 内に保持する（削除しない）
3. WHEN 以前利用した科目が再度 Active_Dataset に指定された場合, THE Quiz_App SHALL 以前の学習記録（統計情報・苦手問題リスト）を復元して画面に表示する
4. IF LocalStorage が利用できない場合, THEN THE Quiz_App SHALL 学習記録の保存・復元が無効であることをコンソールに警告し、クイズ機能自体は正常に動作する

### Requirement 6: エラーハンドリング

**User Story:** As a Manager, I want データセット設定に問題がある場合にわかりやすいエラーが表示されてほしい, so that 設定ミスを素早く特定・修正できる

#### Acceptance Criteria

1. IF Dataset_Definition の取得でHTTPエラーまたはネットワークエラーが発生した場合, THEN THE Quiz_App SHALL 定義ファイル（datasets/datasets.json）が取得できなかった旨のエラーメッセージを画面上に表示する
2. IF Dataset_Definition で指定されたサブディレクトリ内の config.json または questions.json が存在しない場合, THEN THE Quiz_App SHALL 取得できなかったファイルのパス（例: datasets/{サブディレクトリ名}/config.json）を含むエラーメッセージを画面上に表示する
3. IF Dataset_Definition のアクティブなサブディレクトリを指定するフィールドが存在しない、空文字、または null の場合, THEN THE Quiz_App SHALL アクティブなデータセットが未指定である旨のエラーメッセージを画面上に表示する
4. IF Dataset_Definition または データセットの config.json / questions.json が有効なJSONとして解析できない場合, THEN THE Quiz_App SHALL 該当ファイル名とJSON解析エラーである旨のエラーメッセージを画面上に表示する
5. IF いずれかのエラーメッセージが表示されている場合, THEN THE Quiz_App SHALL クイズ機能（出題・回答・採点）を開始できない状態とする
