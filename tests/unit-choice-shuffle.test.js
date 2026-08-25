import { describe, it, expect, beforeEach, vi } from 'vitest';

/**
 * 選択肢シャッフルのユニットテスト
 *
 * 目的: 出題時に選択肢がランダムに並び替えられ、正解の位置が特定のインデックスに
 *       固定されないことを保証する。元データが正解を常に同じ位置に置いていても、
 *       ユーザーには毎回異なる順序で提示されることを確認する。
 *
 * 検証内容:
 *  1. showQuestion() が選択肢をシャッフルし、正解位置(answer)を追従させる
 *  2. シャッフル後も「正解の選択肢テキスト」は元の正解テキストと一致する
 *  3. 多数試行で正解位置が複数のインデックスに分散する（1か所に固定されない）
 */

// showQuestion() が参照するDOM要素を用意する最小HTML
const quizHTML = `
<div id="progress-info"></div>
<div id="category-badge"></div>
<div id="question-text"></div>
<div id="explanation" style="display:none"><span id="explanation-text"></span></div>
<button id="next-btn"></button>
<div id="choices"></div>
`;

/**
 * app.js を eval でロードし、テストに必要な関数と内部状態への参照を公開する。
 * app.js はグローバルスコープに関数を定義しているため、Function でラップして
 * 末尾で必要なシンボルを return する。
 */
async function loadAppModule() {
  const fs = await import('fs');
  const path = await import('path');
  const appPath = path.default.resolve(__dirname, '..', 'app.js');
  const appCode = fs.default.readFileSync(appPath, 'utf-8');

  // 起動時の init() 自動実行を無効化
  const modifiedCode = appCode.replace(/^\s*init\(\)\s*;?\s*$/m, '// init() disabled for test');

  // currentQuestions / currentIndex はモジュール内のクロージャ変数なので、
  // テストから差し替えられるようアクセサを公開する
  const fn = new Function(
    modifiedCode +
    '\nreturn {' +
    '  shuffle,' +
    '  showQuestion,' +
    '  setState: (qs, idx) => { currentQuestions = qs; currentIndex = idx; },' +
    '  getCurrent: () => currentQuestions[currentIndex]' +
    '};'
  );
  return fn();
}

describe('選択肢シャッフルのユニットテスト', () => {
  beforeEach(() => {
    document.body.innerHTML = quizHTML;
    vi.restoreAllMocks();
  });

  it('shuffle は元配列を変更せず、同じ要素集合を返す', async () => {
    const { shuffle } = await loadAppModule();
    const original = [0, 1, 2, 3];
    const result = shuffle(original);
    expect(original).toEqual([0, 1, 2, 3]); // 非破壊
    expect([...result].sort()).toEqual([0, 1, 2, 3]); // 要素は保持
  });

  it('showQuestion 後、正解インデックスが指す選択肢テキストが元の正解と一致する', async () => {
    const { showQuestion, setState, getCurrent } = await loadAppModule();

    // 元データは正解を常に index=1（上から2番目）に固定
    const correctText = '正解の選択肢';
    for (let trial = 0; trial < 50; trial++) {
      const q = {
        question: 'Q',
        category: 'C',
        explanation: 'E',
        choices: ['ダミー1', correctText, 'ダミー3', 'ダミー4'],
        answer: 1
      };
      setState([q], 0);
      showQuestion();

      const current = getCurrent();
      // シャッフル後の並びで、answer が指す位置が正解テキストであること
      expect(current.shuffledChoices[current.answer]).toBe(correctText);
    }
  });

  it('多数試行で正解位置が単一インデックスに固定されない', async () => {
    const { showQuestion, setState } = await loadAppModule();

    const positions = new Set();
    for (let trial = 0; trial < 200; trial++) {
      const q = {
        question: 'Q',
        category: 'C',
        explanation: 'E',
        choices: ['A', 'B', 'C', 'D'],
        answer: 1
      };
      setState([q], 0);
      showQuestion();
      positions.add(q.answer);
    }
    // 4択なので、200回試行すれば理論上ほぼ確実に複数の位置が出現する
    expect(positions.size).toBeGreaterThan(1);
  });

  it('同じ問題を再描画してもシャッフル済みの並びは変わらない（回答確定後の再描画対策）', async () => {
    const { showQuestion, setState, getCurrent } = await loadAppModule();
    const q = {
      question: 'Q',
      category: 'C',
      explanation: 'E',
      choices: ['A', 'B', 'C', 'D'],
      answer: 1
    };
    setState([q], 0);
    showQuestion();
    const firstOrder = [...getCurrent().shuffledChoices];
    const firstAnswer = getCurrent().answer;

    showQuestion(); // 再描画
    expect(getCurrent().shuffledChoices).toEqual(firstOrder);
    expect(getCurrent().answer).toBe(firstAnswer);
  });
});
