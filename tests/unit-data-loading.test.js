import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * データ読み込みフローのユニットテスト
 * Requirements: 4.2, 6.1, 6.2
 *
 * 正常系: datasets.json → config.json → questions.json の3段階fetchが順に実行されることを確認
 * 異常系: 各段階でエラーメッセージが表示されることを確認
 */

// テスト用最小HTML
const minimalHTML = `
<div id="app-title">問題集</div>
<div id="app-subtitle">読み込み中...</div>
<div id="exam-mode-desc"></div>
<div id="stat-basic-total">0</div>
<div id="stat-basic-rate">-%</div>
<div id="stat-exam-total">0</div>
<div id="stat-exam-rate">-%</div>
<div id="stat-exams">0</div>
<div id="weak-count-basic">0</div>
<div id="weak-count-exam">0</div>
<button class="mode-btn">テスト</button>
`;

describe('データ読み込みフローのユニットテスト', () => {
  let fetchCallOrder;

  beforeEach(() => {
    document.body.innerHTML = minimalHTML;
    fetchCallOrder = [];
    vi.restoreAllMocks();
  });

  /**
   * fetchモックを作成するヘルパー
   * @param {object} responses - URLパターンごとのレスポンス定義
   */
  function mockFetch(responses) {
    global.fetch = vi.fn((url) => {
      fetchCallOrder.push(url);
      const response = responses[url];
      if (!response) {
        return Promise.reject(new Error(`Network error: ${url}`));
      }
      if (response.networkError) {
        return Promise.reject(new Error(`Network error: ${url}`));
      }
      if (response.httpError) {
        return Promise.resolve({
          ok: false,
          status: response.status || 404,
          json: () => Promise.reject(new Error('Cannot parse error response'))
        });
      }
      if (response.jsonError) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.reject(new SyntaxError('Unexpected token'))
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(response.data)
      });
    });
  }

  // テスト用の config と questions
  const validConfig = {
    appId: 'test-app',
    title: 'テスト',
    subtitle: 'テスト用',
    passRate: 60,
    examDistribution: { 'カテゴリA': 5 },
    theme: { gradientFrom: '#333', gradientTo: '#666', shadow: 'rgba(0,0,0,0.3)' }
  };

  const validQuestions = [
    {
      id: 1,
      category: 'カテゴリA',
      basic: { question: 'Q1', choices: ['A', 'B', 'C', 'D'], answer: 0 },
      exam: { question: 'Q1E', choices: ['A', 'B', 'C', 'D'], answer: 1 },
      explanation: '解説'
    }
  ];

  describe('正常系', () => {
    it('3段階fetchが順にdatasets.json → config.json → questions.json で実行される', async () => {
      mockFetch({
        'datasets/datasets.json': { data: { active: 'mydata' } },
        'datasets/mydata/config.json': { data: validConfig },
        'datasets/mydata/questions.json': { data: validQuestions }
      });

      // app.js を動的にロードしてinit()を実行
      // ここではinit関数のロジックを再現してテストする
      const { init } = await loadAppModule();
      await init();

      // 3つのfetchが正しい順序で呼ばれたことを確認
      expect(fetchCallOrder).toEqual([
        'datasets/datasets.json',
        'datasets/mydata/config.json',
        'datasets/mydata/questions.json'
      ]);
    });

    it('正常完了後にタイトルが更新される', async () => {
      mockFetch({
        'datasets/datasets.json': { data: { active: 'mydata' } },
        'datasets/mydata/config.json': { data: validConfig },
        'datasets/mydata/questions.json': { data: validQuestions }
      });

      const { init } = await loadAppModule();
      await init();

      expect(document.getElementById('app-title').textContent).toBe('テスト');
      expect(document.getElementById('app-subtitle').textContent).toBe('テスト用');
    });
  });

  describe('datasets.json 取得失敗', () => {
    it('HTTP エラー時にエラーメッセージが表示される', async () => {
      mockFetch({
        'datasets/datasets.json': { httpError: true, status: 404 }
      });

      const { init } = await loadAppModule();
      await init();

      const subtitle = document.getElementById('app-subtitle');
      expect(subtitle.textContent).toContain('datasets/datasets.json');
      expect(subtitle.style.color).toBe('rgb(255, 82, 82)');
    });

    it('ネットワークエラー時にエラーメッセージが表示される', async () => {
      mockFetch({
        'datasets/datasets.json': { networkError: true }
      });

      const { init } = await loadAppModule();
      await init();

      const subtitle = document.getElementById('app-subtitle');
      expect(subtitle.textContent).toContain('datasets/datasets.json');
    });

    it('JSON解析エラー時にエラーメッセージが表示される', async () => {
      mockFetch({
        'datasets/datasets.json': { jsonError: true }
      });

      const { init } = await loadAppModule();
      await init();

      const subtitle = document.getElementById('app-subtitle');
      expect(subtitle.textContent).toContain('datasets/datasets.json');
      expect(subtitle.textContent).toContain('JSON解析');
    });
  });

  describe('config.json 取得失敗', () => {
    it('HTTP エラー時にパスを含むエラーメッセージが表示される', async () => {
      mockFetch({
        'datasets/datasets.json': { data: { active: 'mydata' } },
        'datasets/mydata/config.json': { httpError: true, status: 500 }
      });

      const { init } = await loadAppModule();
      await init();

      const subtitle = document.getElementById('app-subtitle');
      expect(subtitle.textContent).toContain('datasets/mydata/config.json');
      expect(subtitle.style.color).toBe('rgb(255, 82, 82)');
    });

    it('JSON解析エラー時にパスを含むエラーメッセージが表示される', async () => {
      mockFetch({
        'datasets/datasets.json': { data: { active: 'mydata' } },
        'datasets/mydata/config.json': { jsonError: true }
      });

      const { init } = await loadAppModule();
      await init();

      const subtitle = document.getElementById('app-subtitle');
      expect(subtitle.textContent).toContain('datasets/mydata/config.json');
      expect(subtitle.textContent).toContain('JSON解析');
    });
  });

  describe('questions.json 取得失敗', () => {
    it('HTTP エラー時にパスを含むエラーメッセージが表示される', async () => {
      mockFetch({
        'datasets/datasets.json': { data: { active: 'mydata' } },
        'datasets/mydata/config.json': { data: validConfig },
        'datasets/mydata/questions.json': { httpError: true, status: 404 }
      });

      const { init } = await loadAppModule();
      await init();

      const subtitle = document.getElementById('app-subtitle');
      expect(subtitle.textContent).toContain('datasets/mydata/questions.json');
      expect(subtitle.style.color).toBe('rgb(255, 82, 82)');
    });

    it('JSON解析エラー時にパスを含むエラーメッセージが表示される', async () => {
      mockFetch({
        'datasets/datasets.json': { data: { active: 'mydata' } },
        'datasets/mydata/config.json': { data: validConfig },
        'datasets/mydata/questions.json': { jsonError: true }
      });

      const { init } = await loadAppModule();
      await init();

      const subtitle = document.getElementById('app-subtitle');
      expect(subtitle.textContent).toContain('datasets/mydata/questions.json');
      expect(subtitle.textContent).toContain('JSON解析');
    });
  });

  describe('後続処理の中断', () => {
    it('datasets.json 失敗時に config.json のfetchが呼ばれない', async () => {
      mockFetch({
        'datasets/datasets.json': { httpError: true }
      });

      const { init } = await loadAppModule();
      await init();

      expect(fetchCallOrder).toEqual(['datasets/datasets.json']);
    });

    it('config.json 失敗時に questions.json のfetchが呼ばれない', async () => {
      mockFetch({
        'datasets/datasets.json': { data: { active: 'mydata' } },
        'datasets/mydata/config.json': { httpError: true }
      });

      const { init } = await loadAppModule();
      await init();

      expect(fetchCallOrder).toEqual([
        'datasets/datasets.json',
        'datasets/mydata/config.json'
      ]);
    });
  });
});

/**
 * app.js のグローバル関数をテスト可能な形で取得するヘルパー
 * app.js はグローバルスコープで関数を定義しているため、
 * script としてロードし、グローバルからアクセスする
 */
async function loadAppModule() {
  // グローバル変数をリセット
  if (global.CONFIG) delete global.CONFIG;
  if (global.appError) delete global.appError;

  // app.js のコードを読み込み、eval でグローバルに展開
  const fs = await import('fs');
  const path = await import('path');
  const appPath = path.default.resolve(__dirname, '..', 'app.js');
  const appCode = fs.default.readFileSync(appPath, 'utf-8');

  // init() の自動呼び出しを無効化してからevalする
  const modifiedCode = appCode.replace(/^\s*init\(\)\s*;?\s*$/m, '// init() disabled for test');

  // eslint-disable-next-line no-eval
  const fn = new Function(modifiedCode + '\nreturn { init, showError, disableQuiz, validateSubdirectoryName, validateActiveField, storageKey, applyConfig, updateStatsDisplay, updateWeakCounts, getStats, saveStats, getWeakQuestions, saveWeakQuestions, addWeakQuestion, removeWeakQuestion, CONFIG: typeof CONFIG !== "undefined" ? CONFIG : {} };');
  const exports = fn();

  return exports;
}
