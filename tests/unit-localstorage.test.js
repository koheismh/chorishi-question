import { describe, it, expect, beforeEach } from 'vitest';

/**
 * LocalStorage分離のユニットテスト
 * Requirements: 5.1, 5.2, 5.3
 *
 * - appId が異なるデータセット間でLocalStorageキーが独立することを確認
 * - 学習記録（stats）の保存・読み込みが正しく動作することを確認
 * - 苦手問題リストの追加・削除が正しく動作することを確認
 */

// MockLocalStorage
class MockLocalStorage {
  constructor() { this.store = {}; }
  getItem(key) { return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null; }
  setItem(key, value) { this.store[key] = String(value); }
  removeItem(key) { delete this.store[key]; }
  clear() { this.store = {}; }
  get length() { return Object.keys(this.store).length; }
  key(i) { return Object.keys(this.store)[i] || null; }
}

// app.js のローカルストレージ関連関数を再現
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

function getWeakQuestions(level) {
  const weak = mockStorage.getItem(storageKey('weak_' + level));
  return weak ? JSON.parse(weak) : [];
}

function saveWeakQuestions(level, weak) {
  mockStorage.setItem(storageKey('weak_' + level), JSON.stringify(weak));
}

function addWeakQuestion(level, questionId) {
  let weak = getWeakQuestions(level);
  if (!weak.includes(questionId)) { weak.push(questionId); saveWeakQuestions(level, weak); }
}

function removeWeakQuestion(level, questionId) {
  let weak = getWeakQuestions(level);
  weak = weak.filter(id => id !== questionId);
  saveWeakQuestions(level, weak);
}

describe('LocalStorage分離のユニットテスト', () => {
  beforeEach(() => {
    CONFIG = {};
    mockStorage = new MockLocalStorage();
  });

  describe('appId によるキーの独立性', () => {
    it('異なる appId で保存した学習記録は互いに影響しない', () => {
      // appId "chorishi" で stats を保存
      CONFIG.appId = 'chorishi';
      const stats1 = { basic: { total: 50, correct: 40 }, exam: { total: 30, correct: 25 }, exams: 3 };
      saveStats(stats1);

      // appId "az900" で stats を保存
      CONFIG.appId = 'az900';
      const stats2 = { basic: { total: 100, correct: 80 }, exam: { total: 60, correct: 50 }, exams: 5 };
      saveStats(stats2);

      // 各 appId で正しいデータが取得できる
      CONFIG.appId = 'chorishi';
      expect(getStats()).toEqual(stats1);

      CONFIG.appId = 'az900';
      expect(getStats()).toEqual(stats2);
    });

    it('異なる appId で苦手問題リストが独立する', () => {
      CONFIG.appId = 'chorishi';
      addWeakQuestion('basic', 1);
      addWeakQuestion('basic', 5);

      CONFIG.appId = 'az900';
      addWeakQuestion('basic', 10);

      // 各 appId で独立したリスト
      CONFIG.appId = 'chorishi';
      expect(getWeakQuestions('basic')).toEqual([1, 5]);

      CONFIG.appId = 'az900';
      expect(getWeakQuestions('basic')).toEqual([10]);
    });

    it('storageKey が quiz_{appId}_{suffix} 形式である', () => {
      CONFIG.appId = 'chorishi';
      expect(storageKey('stats')).toBe('quiz_chorishi_stats');
      expect(storageKey('weak_basic')).toBe('quiz_chorishi_weak_basic');

      CONFIG.appId = 'az900';
      expect(storageKey('stats')).toBe('quiz_az900_stats');
    });
  });

  describe('学習記録（stats）の保存・読み込み', () => {
    beforeEach(() => {
      CONFIG.appId = 'test-app';
    });

    it('未保存時はデフォルト値が返る', () => {
      const stats = getStats();
      expect(stats).toEqual({
        basic: { total: 0, correct: 0 },
        exam: { total: 0, correct: 0 },
        exams: 0
      });
    });

    it('保存した stats がそのまま復元される', () => {
      const original = { basic: { total: 10, correct: 8 }, exam: { total: 5, correct: 3 }, exams: 2 };
      saveStats(original);
      expect(getStats()).toEqual(original);
    });

    it('上書き保存が正しく動作する', () => {
      saveStats({ basic: { total: 1, correct: 1 }, exam: { total: 0, correct: 0 }, exams: 0 });
      saveStats({ basic: { total: 2, correct: 1 }, exam: { total: 1, correct: 0 }, exams: 1 });

      const result = getStats();
      expect(result.basic.total).toBe(2);
      expect(result.exams).toBe(1);
    });
  });

  describe('苦手問題リストの追加・削除', () => {
    beforeEach(() => {
      CONFIG.appId = 'test-app';
    });

    it('未保存時は空配列が返る', () => {
      expect(getWeakQuestions('basic')).toEqual([]);
      expect(getWeakQuestions('exam')).toEqual([]);
    });

    it('addWeakQuestion で問題IDが追加される', () => {
      addWeakQuestion('basic', 1);
      addWeakQuestion('basic', 3);
      addWeakQuestion('basic', 7);

      expect(getWeakQuestions('basic')).toEqual([1, 3, 7]);
    });

    it('同じIDを重複追加しない', () => {
      addWeakQuestion('basic', 5);
      addWeakQuestion('basic', 5);
      addWeakQuestion('basic', 5);

      expect(getWeakQuestions('basic')).toEqual([5]);
    });

    it('removeWeakQuestion で指定IDが削除される', () => {
      addWeakQuestion('exam', 1);
      addWeakQuestion('exam', 2);
      addWeakQuestion('exam', 3);

      removeWeakQuestion('exam', 2);

      expect(getWeakQuestions('exam')).toEqual([1, 3]);
    });

    it('存在しないIDの削除はエラーにならない', () => {
      addWeakQuestion('basic', 1);
      removeWeakQuestion('basic', 99);

      expect(getWeakQuestions('basic')).toEqual([1]);
    });

    it('basic と exam のレベルが独立する', () => {
      addWeakQuestion('basic', 1);
      addWeakQuestion('basic', 2);
      addWeakQuestion('exam', 10);

      expect(getWeakQuestions('basic')).toEqual([1, 2]);
      expect(getWeakQuestions('exam')).toEqual([10]);
    });
  });
});
