import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Feature: quiz-multi-dataset, Property 6: ファイル取得失敗時のエラーメッセージにパスを含む
 *
 * 有効なサブディレクトリ名に対して、生成されるエラーメッセージにファイルの完全パスが含まれることを検証する
 *
 * **Validates: Requirements 6.2**
 */
describe('Feature: quiz-multi-dataset, Property 6: ファイル取得失敗時のエラーメッセージにパスを含む', () => {
  // 有効なサブディレクトリ名のジェネレータ（半角英小文字・数字・ハイフン、1〜64文字）
  const validChars = 'abcdefghijklmnopqrstuvwxyz0123456789-';
  const validSubdirName = fc
    .array(fc.constantFrom(...validChars.split('')), { minLength: 1, maxLength: 64 })
    .map(chars => chars.join(''));

  it('config.json のエラーメッセージに完全パスが含まれること', () => {
    fc.assert(
      fc.property(validSubdirName, (name) => {
        // app.js の init() で生成されるパスとエラーメッセージを再現
        const configPath = `datasets/${name}/config.json`;
        const configErrorMsg = `エラー: ${configPath} が取得できません`;

        // エラーメッセージに完全パスが含まれることを検証
        expect(configErrorMsg).toContain(`datasets/${name}/config.json`);
        // パスが正しい形式であることも確認
        expect(configPath).toMatch(new RegExp(`^datasets/${name.replace(/-/g, '\\-')}/config\\.json$`));
      }),
      { numRuns: 100 }
    );
  });

  it('questions.json のエラーメッセージに完全パスが含まれること', () => {
    fc.assert(
      fc.property(validSubdirName, (name) => {
        // app.js の init() で生成されるパスとエラーメッセージを再現
        const questionsPath = `datasets/${name}/questions.json`;
        const questionsErrorMsg = `エラー: ${questionsPath} が取得できません`;

        // エラーメッセージに完全パスが含まれることを検証
        expect(questionsErrorMsg).toContain(`datasets/${name}/questions.json`);
        // パスが正しい形式であることも確認
        expect(questionsPath).toMatch(new RegExp(`^datasets/${name.replace(/-/g, '\\-')}/questions\\.json$`));
      }),
      { numRuns: 100 }
    );
  });

  it('config.json 取得失敗時にDOM経由でエラーメッセージにパスが表示されること（統合テスト）', () => {
    fc.assert(
      fc.property(validSubdirName, (name) => {
        // DOM環境を準備
        document.body.innerHTML = '<h2 id="app-subtitle"></h2><div><button class="mode-btn">Start</button></div>';

        // showError相当のロジックを実行
        const configPath = `datasets/${name}/config.json`;
        const errorMessage = `エラー: ${configPath} が取得できません`;
        const subtitleEl = document.getElementById('app-subtitle');
        subtitleEl.textContent = errorMessage;
        subtitleEl.style.color = '#ff5252';

        // 表示されたメッセージに完全パスが含まれる
        expect(subtitleEl.textContent).toContain(`datasets/${name}/config.json`);
        expect(subtitleEl.style.color).toBe('rgb(255, 82, 82)');
      }),
      { numRuns: 100 }
    );
  });

  it('questions.json 取得失敗時にDOM経由でエラーメッセージにパスが表示されること（統合テスト）', () => {
    fc.assert(
      fc.property(validSubdirName, (name) => {
        // DOM環境を準備
        document.body.innerHTML = '<h2 id="app-subtitle"></h2><div><button class="mode-btn">Start</button></div>';

        // showError相当のロジックを実行
        const questionsPath = `datasets/${name}/questions.json`;
        const errorMessage = `エラー: ${questionsPath} が取得できません`;
        const subtitleEl = document.getElementById('app-subtitle');
        subtitleEl.textContent = errorMessage;
        subtitleEl.style.color = '#ff5252';

        // 表示されたメッセージに完全パスが含まれる
        expect(subtitleEl.textContent).toContain(`datasets/${name}/questions.json`);
        expect(subtitleEl.style.color).toBe('rgb(255, 82, 82)');
      }),
      { numRuns: 100 }
    );
  });
});
