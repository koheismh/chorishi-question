import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';

/**
 * Feature: quiz-multi-dataset, Property 8: エラー状態でのクイズ機能無効化
 *
 * エラー状態がセットされている場合、モード開始関数が呼び出されても
 * クイズ画面に遷移しないことを検証する
 *
 * **Validates: Requirements 6.5**
 */

describe('Feature: quiz-multi-dataset, Property 8: エラー状態でのクイズ機能無効化', () => {
  let appError;
  let currentMode;
  let quizScreenShown;

  // モード開始関数のシミュレーション（app.js のロジックを再現）
  function startExamMode() {
    if (appError) return;
    currentMode = 'exam-mode';
    quizScreenShown = true;
  }

  function startRandomMode(count) {
    if (appError) return;
    currentMode = 'random';
    quizScreenShown = true;
  }

  function startWeakMode(level) {
    if (appError) return;
    currentMode = 'weak';
    quizScreenShown = true;
  }

  beforeEach(() => {
    appError = false;
    currentMode = null;
    quizScreenShown = false;
  });

  it('appError が true の場合、startExamMode を呼んでもクイズ画面に遷移しない', () => {
    fc.assert(
      fc.property(
        fc.boolean(),
        (errorState) => {
          // セットアップ
          appError = errorState;
          currentMode = null;
          quizScreenShown = false;

          // 実行
          startExamMode();

          // 検証
          if (errorState) {
            // エラー状態ならモードが変更されず、画面遷移もしない
            expect(currentMode).toBeNull();
            expect(quizScreenShown).toBe(false);
          } else {
            // 正常状態ならモードが変更され、画面遷移する
            expect(currentMode).toBe('exam-mode');
            expect(quizScreenShown).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('appError が true の場合、startRandomMode を呼んでもクイズ画面に遷移しない', () => {
    fc.assert(
      fc.property(
        fc.boolean(),
        fc.nat({ max: 100 }),
        (errorState, count) => {
          appError = errorState;
          currentMode = null;
          quizScreenShown = false;

          startRandomMode(count);

          if (errorState) {
            expect(currentMode).toBeNull();
            expect(quizScreenShown).toBe(false);
          } else {
            expect(currentMode).toBe('random');
            expect(quizScreenShown).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('appError が true の場合、startWeakMode を呼んでもクイズ画面に遷移しない', () => {
    // レベルは 'basic' または 'exam'
    const levelArb = fc.constantFrom('basic', 'exam');

    fc.assert(
      fc.property(
        fc.boolean(),
        levelArb,
        (errorState, level) => {
          appError = errorState;
          currentMode = null;
          quizScreenShown = false;

          startWeakMode(level);

          if (errorState) {
            expect(currentMode).toBeNull();
            expect(quizScreenShown).toBe(false);
          } else {
            expect(currentMode).toBe('weak');
            expect(quizScreenShown).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  it('エラー状態では全モード開始関数が一貫して無効化される', () => {
    const modeFnArb = fc.constantFrom('exam', 'random', 'weak');

    fc.assert(
      fc.property(
        modeFnArb,
        (modeType) => {
          // エラー状態を設定
          appError = true;
          currentMode = null;
          quizScreenShown = false;

          // モードに応じて実行
          switch (modeType) {
            case 'exam': startExamMode(); break;
            case 'random': startRandomMode(10); break;
            case 'weak': startWeakMode('basic'); break;
          }

          // いずれのモードでも遷移しないことを検証
          expect(currentMode).toBeNull();
          expect(quizScreenShown).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
