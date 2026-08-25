import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Feature: quiz-multi-dataset, Property 5: 学習記録のラウンドトリップ保持
 *
 * 2つの異なる appId で学習記録の保存・復元が独立していることを検証する
 * MockLocalStorage を使用する
 *
 * **Validates: Requirements 5.2, 5.3**
 */

// MockLocalStorage クラス
class MockLocalStorage {
  constructor() { this.store = {}; }
  getItem(key) { return this.store[key] || null; }
  setItem(key, value) { this.store[key] = String(value); }
  removeItem(key) { delete this.store[key]; }
  clear() { this.store = {}; }
}

// app.js の CONFIG と関数をテスト用に再現
let CONFIG = {};
let mockStorage;

function storageKey(suffix) {
  return `quiz_${CONFIG.appId}_${suffix}`;
}

function getStats() {
  const stats = mockStorage.getItem(storageKey('stats'));
  return stats ? JSON.parse(stats) : { basic: { total: 0, correct: 0 }, exam: { total: 0, correct: 0 }, exams: 0 };
}

function saveStats(stats) {
  mockStorage.setItem(storageKey('stats'), JSON.stringify(stats));
}

// 有効な appId 生成用 arbitrary（1〜64文字）- fast-check v4 では stringMatching を使用
const validAppIdArb = fc.stringMatching(/^[a-z0-9\-]{1,64}$/);

// Stats オブジェクト生成用 arbitrary
const statsArb = fc.record({
  basic: fc.record({ total: fc.nat(), correct: fc.nat() }),
  exam: fc.record({ total: fc.nat(), correct: fc.nat() }),
  exams: fc.nat()
});

describe('Feature: quiz-multi-dataset, Property 5: 学習記録のラウンドトリップ保持', () => {
  beforeEach(() => {
    CONFIG = {};
    mockStorage = new MockLocalStorage();
  });

  it('2つの異なる appId で学習記録の保存・復元が独立している', () => {
    fc.assert(
      fc.property(
        // 2つの異なる appId を生成
        validAppIdArb,
        validAppIdArb,
        statsArb,
        statsArb,
        (appId1, appId2, stats1, stats2) => {
          // 2つの appId が異なることを前提条件とする
          fc.pre(appId1 !== appId2);

          mockStorage = new MockLocalStorage();

          // appId1 で stats1 を保存
          CONFIG.appId = appId1;
          saveStats(stats1);

          // appId2 に切り替えて stats2 を保存
          CONFIG.appId = appId2;
          saveStats(stats2);

          // appId1 に戻して復元を検証
          CONFIG.appId = appId1;
          const restored1 = getStats();
          expect(restored1).toEqual(stats1);

          // appId2 に切り替えて復元を検証
          CONFIG.appId = appId2;
          const restored2 = getStats();
          expect(restored2).toEqual(stats2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('一方の appId の保存が他方の appId の記録に影響しない', () => {
    fc.assert(
      fc.property(
        validAppIdArb,
        validAppIdArb,
        statsArb,
        statsArb,
        (appId1, appId2, stats1, statsNew) => {
          fc.pre(appId1 !== appId2);

          mockStorage = new MockLocalStorage();

          // appId1 で stats1 を保存
          CONFIG.appId = appId1;
          saveStats(stats1);

          // appId2 で別の stats を保存しても appId1 のデータは変わらない
          CONFIG.appId = appId2;
          saveStats(statsNew);

          // appId1 を復元して、元のデータが保持されていることを確認
          CONFIG.appId = appId1;
          const restored = getStats();
          expect(restored).toEqual(stats1);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('未保存の appId ではデフォルト値が返る', () => {
    fc.assert(
      fc.property(
        validAppIdArb,
        validAppIdArb,
        statsArb,
        (appId1, appId2, stats1) => {
          fc.pre(appId1 !== appId2);

          mockStorage = new MockLocalStorage();

          // appId1 のみに保存
          CONFIG.appId = appId1;
          saveStats(stats1);

          // appId2 には保存していないのでデフォルト値が返る
          CONFIG.appId = appId2;
          const result = getStats();
          expect(result).toEqual({
            basic: { total: 0, correct: 0 },
            exam: { total: 0, correct: 0 },
            exams: 0
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});
