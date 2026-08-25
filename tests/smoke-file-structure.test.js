import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

// プロジェクトルートのパスを取得
const rootDir = path.resolve(__dirname, '..');

/**
 * CSS分離とJS分離のスモークテスト
 * Requirements: 1.1, 1.2, 1.3, 2.1, 2.2, 2.3
 */
describe('CSS分離とJS分離のスモークテスト', () => {
  // ファイル読み込み
  const styleCss = fs.readFileSync(path.join(rootDir, 'style.css'), 'utf-8');
  const appJs = fs.readFileSync(path.join(rootDir, 'app.js'), 'utf-8');
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8');

  describe('style.css にキーCSSセレクタが含まれる', () => {
    const expectedSelectors = [
      '.container',
      '.header',
      '.tab-btn',
      '.mode-btn',
      '.quiz-screen',
      '.choice-btn',
      '.result-screen',
      '.modal-overlay',
      '.next-btn',
      '.stats-section',
      '.reset-btn',
      '.explanation',
    ];

    expectedSelectors.forEach((selector) => {
      it(`style.css に "${selector}" セレクタが含まれる`, () => {
        expect(styleCss).toContain(selector);
      });
    });
  });

  describe('app.js に全グローバル関数が定義されている', () => {
    const expectedFunctions = [
      'validateSubdirectoryName',
      'validateActiveField',
      'showError',
      'disableQuiz',
      'isLocalStorageAvailable',
      'init',
      'applyConfig',
      'storageKey',
      'getStats',
      'saveStats',
      'getWeakQuestions',
      'saveWeakQuestions',
      'addWeakQuestion',
      'removeWeakQuestion',
      'resetStats',
      'updateStatsDisplay',
      'updateWeakCounts',
      'switchTab',
      'startExamMode',
      'showRandomModal',
      'closeModal',
      'startRandomMode',
      'startWeakMode',
      'showQuizScreen',
      'showQuestion',
      'selectAnswer',
      'nextQuestion',
      'showResult',
      'goHome',
      'retryMode',
      'shuffle',
    ];

    expectedFunctions.forEach((funcName) => {
      it(`app.js に関数 "${funcName}" が定義されている`, () => {
        // function宣言 or 変数への代入（const/let/var funcName = ...）をチェック
        const funcPattern = new RegExp(
          `(function\\s+${funcName}\\s*\\(|(?:const|let|var)\\s+${funcName}\\s*=)`
        );
        expect(styleCss + appJs).toMatch(funcPattern);
      });
    });
  });

  describe('index.html に <style> 要素（インラインCSS）が含まれない', () => {
    it('index.html に <style タグが含まれない', () => {
      // <style> タグが存在しないことを確認（内容を持つもの）
      const styleTagPattern = /<style[\s>][\s\S]*?<\/style>/i;
      expect(indexHtml).not.toMatch(styleTagPattern);
    });
  });

  describe('index.html にインライン <script> 要素が含まれない', () => {
    it('index.html にインライン script（コンテンツを含むscriptタグ）が含まれない', () => {
      // src属性を持たない<script>タグで、内部にコンテンツがあるものを検出
      // <script src="app.js"></script> のような空の外部スクリプトタグはOK
      const inlineScriptPattern = /<script(?![^>]*\bsrc\b)[^>]*>[\s\S]+?<\/script>/i;
      expect(indexHtml).not.toMatch(inlineScriptPattern);
    });
  });

  describe('index.html に外部リソース読み込みタグが含まれる', () => {
    it('index.html に <link rel="stylesheet" href="style.css"> が含まれる', () => {
      const linkPattern = /<link[^>]*rel=["']stylesheet["'][^>]*href=["']style\.css["'][^>]*>/i;
      expect(indexHtml).toMatch(linkPattern);
    });

    it('index.html に <script src="app.js"></script> が含まれる', () => {
      const scriptPattern = /<script[^>]*src=["']app\.js["'][^>]*><\/script>/i;
      expect(indexHtml).toMatch(scriptPattern);
    });
  });
});
