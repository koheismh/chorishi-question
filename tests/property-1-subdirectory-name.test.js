import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * Property 1: サブディレクトリ名バリデーションの正確性
 * 
 * 任意の文字列に対して validateSubdirectoryName() の結果が
 * /^[a-z0-9\-]{1,64}$/.test(name) と等価であることを検証する。
 * 
 * Feature: quiz-multi-dataset, Property 1: サブディレクトリ名バリデーションの正確性
 * 
 * **Validates: Requirements 3.3, 3.5**
 */

// app.js からバリデーション関数を取得するためにファイルを読み込む
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appCode = fs.readFileSync(path.resolve(__dirname, '../app.js'), 'utf-8');

// validateSubdirectoryName 関数を抽出して評価する
// app.js はグローバルスコープで関数定義しているため、
// DOM操作やfetchを含む部分を避けて関数だけを取り出す
const validateSubdirectoryName = new Function(
  `
  const document = { getElementById: () => ({ textContent: '', style: {} }), querySelectorAll: () => [] };
  const localStorage = { setItem: () => {}, getItem: () => null, removeItem: () => {} };
  const fetch = () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
  const window = { scrollTo: () => {} };
  const alert = () => {};
  const confirm = () => false;
  const console = { warn: () => {}, log: () => {} };
  const event = { target: { classList: { add: () => {}, remove: () => {} } } };
  ${appCode}
  return validateSubdirectoryName;
  `
)();

// リファレンス実装（テスト対象と比較するための正規表現による判定）
const referenceValidation = (name) => /^[a-z0-9\-]{1,64}$/.test(name);

describe('Feature: quiz-multi-dataset, Property 1: サブディレクトリ名バリデーションの正確性', () => {

  it('任意の文字列に対して validateSubdirectoryName の結果が正規表現 /^[a-z0-9\\-]{1,64}$/ と等価であること', () => {
    fc.assert(
      fc.property(fc.string(), (input) => {
        const actual = validateSubdirectoryName(input);
        const expected = referenceValidation(input);
        return actual === expected;
      }),
      { numRuns: 100 }
    );
  });

  it('有効な文字セット（小文字英字・数字・ハイフン）で構成された1〜64文字の文字列に対して true を返すこと', () => {
    // 有効なサブディレクトリ名を生成するジェネレータ（正規表現ベース）
    const validNameArb = fc.stringMatching(/^[a-z0-9\-]{1,64}$/);

    fc.assert(
      fc.property(validNameArb, (input) => {
        const actual = validateSubdirectoryName(input);
        const expected = referenceValidation(input);
        // 有効な文字のみ・1〜64文字なので両方 true になるはず
        return actual === true && expected === true;
      }),
      { numRuns: 100 }
    );
  });

  it('空文字に対して false を返すこと', () => {
    expect(validateSubdirectoryName('')).toBe(false);
    expect(referenceValidation('')).toBe(false);
  });

  it('65文字以上の有効文字列に対して false を返すこと', () => {
    const longString = 'a'.repeat(65);
    expect(validateSubdirectoryName(longString)).toBe(false);
    expect(referenceValidation(longString)).toBe(false);
  });

  it('大文字を含む文字列に対して false を返すこと', () => {
    // 大文字のみで構成された文字列を生成
    const upperCaseArb = fc.stringMatching(/^[A-Z]{1,10}$/);

    fc.assert(
      fc.property(upperCaseArb, (input) => {
        return validateSubdirectoryName(input) === false;
      }),
      { numRuns: 100 }
    );
  });

  it('特殊文字・マルチバイト文字を含む文字列に対して validateSubdirectoryName と正規表現の結果が一致すること', () => {
    // 特殊文字やマルチバイト文字を含む入力のテスト
    // fc.string() はデフォルトでUnicode文字を含む文字列を生成する
    fc.assert(
      fc.property(fc.string({ minLength: 1, maxLength: 100 }), (input) => {
        const actual = validateSubdirectoryName(input);
        const expected = referenceValidation(input);
        return actual === expected;
      }),
      { numRuns: 100 }
    );
  });
});
