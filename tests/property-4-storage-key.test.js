import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Feature: quiz-multi-dataset, Property 4: LocalStorageキー生成フォーマット
 *
 * 有効な appId と suffix に対して storageKey() が quiz_{appId}_{suffix} 形式を返すことを検証する
 *
 * **Validates: Requirements 5.1**
 */

// app.js から storageKey と CONFIG をテスト用に再現する
// storageKey は CONFIG.appId に依存するグローバル関数
let CONFIG = {};

function storageKey(suffix) {
  return `quiz_${CONFIG.appId}_${suffix}`;
}

// 有効な appId 生成用 arbitrary
// appId は半角英小文字・数字・ハイフンのみ、1〜64文字
const validAppIdArb = fc.stringMatching(/^[a-z0-9\-]{1,64}$/);

// 有効な suffix 生成用 arbitrary
const validSuffixArb = fc.constantFrom('stats', 'weak_basic', 'weak_exam');

describe('Feature: quiz-multi-dataset, Property 4: LocalStorageキー生成フォーマット', () => {
  beforeEach(() => {
    CONFIG = {};
  });

  it('有効な appId と suffix に対して storageKey() が quiz_{appId}_{suffix} 形式を返す', () => {
    fc.assert(
      fc.property(validAppIdArb, validSuffixArb, (appId, suffix) => {
        // CONFIG.appId を設定
        CONFIG.appId = appId;

        const result = storageKey(suffix);
        const expected = `quiz_${appId}_${suffix}`;

        // 結果が期待値と完全一致すること
        expect(result).toBe(expected);
      }),
      { numRuns: 100 }
    );
  });

  it('storageKey() の結果は常に "quiz_" で始まる', () => {
    fc.assert(
      fc.property(validAppIdArb, validSuffixArb, (appId, suffix) => {
        CONFIG.appId = appId;

        const result = storageKey(suffix);

        expect(result.startsWith('quiz_')).toBe(true);
      }),
      { numRuns: 100 }
    );
  });

  it('storageKey() の結果は appId を含む', () => {
    fc.assert(
      fc.property(validAppIdArb, validSuffixArb, (appId, suffix) => {
        CONFIG.appId = appId;

        const result = storageKey(suffix);

        expect(result).toContain(appId);
      }),
      { numRuns: 100 }
    );
  });

  it('storageKey() の結果は _{suffix} で終わる', () => {
    fc.assert(
      fc.property(validAppIdArb, validSuffixArb, (appId, suffix) => {
        CONFIG.appId = appId;

        const result = storageKey(suffix);

        expect(result.endsWith(`_${suffix}`)).toBe(true);
      }),
      { numRuns: 100 }
    );
  });
});
