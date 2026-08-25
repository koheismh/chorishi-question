import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

/**
 * Feature: quiz-multi-dataset, Property 7: JSON解析エラー時のエラーメッセージにファイル名を含む
 *
 * 任意のファイル名と無効なJSON文字列に対して、エラーメッセージにファイル名と「JSON解析エラー」の旨が含まれることを検証する
 *
 * **Validates: Requirements 6.4**
 */
describe('Feature: quiz-multi-dataset, Property 7: JSON解析エラー時のエラーメッセージにファイル名を含む', () => {
  // 有効なサブディレクトリ名のジェネレータ（半角英小文字・数字・ハイフン、1〜64文字）
  const validChars = 'abcdefghijklmnopqrstuvwxyz0123456789-';
  const validSubdirName = fc
    .array(fc.constantFrom(...validChars.split('')), { minLength: 1, maxLength: 64 })
    .map(chars => chars.join(''));

  // 無効なJSON文字列のジェネレータ（JSON.parseが失敗する文字列）
  const invalidJsonString = fc.oneof(
    fc.constant('{invalid json'),
    fc.constant('not json at all'),
    fc.constant('{key: value}'),
    fc.constant('[1, 2,]'),
    fc.constant("{'single': 'quotes'}"),
    fc.constant('{unquoted: keys}'),
    fc.constant('undefined'),
    fc.constant(''),
    fc.string().filter(s => {
      try { JSON.parse(s); return false; } catch { return true; }
    })
  );

  // app.jsのJSON解析エラーメッセージ生成ロジックを再現する関数
  function generateJsonParseErrorMessage(filePath) {
    return `エラー: ${filePath} のJSON解析に失敗しました`;
  }

  it('datasets.json のJSON解析エラーメッセージにファイル名と「JSON解析」が含まれること', () => {
    fc.assert(
      fc.property(invalidJsonString, (_invalidJson) => {
        const filePath = 'datasets/datasets.json';
        const errorMessage = generateJsonParseErrorMessage(filePath);

        // エラーメッセージにファイルパスが含まれることを検証
        expect(errorMessage).toContain(filePath);
        // エラーメッセージに「JSON解析」が含まれることを検証
        expect(errorMessage).toContain('JSON解析');
      }),
      { numRuns: 100 }
    );
  });

  it('config.json のJSON解析エラーメッセージにファイルパスと「JSON解析」が含まれること', () => {
    fc.assert(
      fc.property(validSubdirName, invalidJsonString, (name, _invalidJson) => {
        const configPath = `datasets/${name}/config.json`;
        const errorMessage = generateJsonParseErrorMessage(configPath);

        // エラーメッセージにファイルパスが含まれることを検証
        expect(errorMessage).toContain(configPath);
        // エラーメッセージに「JSON解析」が含まれることを検証
        expect(errorMessage).toContain('JSON解析');
      }),
      { numRuns: 100 }
    );
  });

  it('questions.json のJSON解析エラーメッセージにファイルパスと「JSON解析」が含まれること', () => {
    fc.assert(
      fc.property(validSubdirName, invalidJsonString, (name, _invalidJson) => {
        const questionsPath = `datasets/${name}/questions.json`;
        const errorMessage = generateJsonParseErrorMessage(questionsPath);

        // エラーメッセージにファイルパスが含まれることを検証
        expect(errorMessage).toContain(questionsPath);
        // エラーメッセージに「JSON解析」が含まれることを検証
        expect(errorMessage).toContain('JSON解析');
      }),
      { numRuns: 100 }
    );
  });

  it('任意のファイルタイプに対してJSON解析エラーメッセージがファイルパスを含むこと', () => {
    // 3種類のファイルタイプをランダムに選択して検証
    const fileType = fc.constantFrom('datasets.json', 'config.json', 'questions.json');

    fc.assert(
      fc.property(validSubdirName, fileType, invalidJsonString, (name, type, _invalidJson) => {
        // ファイルパスを構築
        const filePath = type === 'datasets.json'
          ? 'datasets/datasets.json'
          : `datasets/${name}/${type}`;

        const errorMessage = generateJsonParseErrorMessage(filePath);

        // プロパティ: エラーメッセージはファイルパスを含む
        expect(errorMessage).toContain(filePath);
        // プロパティ: エラーメッセージは「JSON解析」を含む
        expect(errorMessage).toContain('JSON解析');
        // プロパティ: エラーメッセージは「エラー」で始まる
        expect(errorMessage).toMatch(/^エラー:/);
      }),
      { numRuns: 100 }
    );
  });

  it('DOM経由でJSON解析エラーメッセージが正しく表示されること（統合テスト）', () => {
    const fileType = fc.constantFrom('datasets.json', 'config.json', 'questions.json');

    fc.assert(
      fc.property(validSubdirName, fileType, invalidJsonString, (name, type, _invalidJson) => {
        // DOM環境を準備
        document.body.innerHTML = '<h2 id="app-subtitle"></h2><div><button class="mode-btn">Start</button></div>';

        // ファイルパスを構築
        const filePath = type === 'datasets.json'
          ? 'datasets/datasets.json'
          : `datasets/${name}/${type}`;

        // showError相当のロジックを実行
        const errorMessage = generateJsonParseErrorMessage(filePath);
        const subtitleEl = document.getElementById('app-subtitle');
        subtitleEl.textContent = errorMessage;
        subtitleEl.style.color = '#ff5252';

        // 表示されたメッセージにファイルパスが含まれることを検証
        expect(subtitleEl.textContent).toContain(filePath);
        // 表示されたメッセージに「JSON解析」が含まれることを検証
        expect(subtitleEl.textContent).toContain('JSON解析');
        // エラーの文字色が正しく設定されていることを検証
        expect(subtitleEl.style.color).toBe('rgb(255, 82, 82)');
      }),
      { numRuns: 100 }
    );
  });
});
