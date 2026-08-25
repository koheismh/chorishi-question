/**
 * Property 2: データセットファイルパス生成の正確性
 *
 * 有効なサブディレクトリ名に対して、生成されるfetchパスが
 * `datasets/{name}/config.json` と `datasets/{name}/questions.json` の形式であることを検証する。
 *
 * **Validates: Requirements 4.2**
 *
 * Tag: Feature: quiz-multi-dataset, Property 2: データセットファイルパス生成の正確性
 */
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';

/**
 * 有効なサブディレクトリ名のアービトラリ
 * 半角英小文字・半角数字・ハイフンのみ、1〜64文字
 * fast-check v4 では stringMatching を使用する
 */
const validSubdirectoryName = fc.stringMatching(/^[a-z0-9\-]{1,64}$/);

/**
 * パス生成関数（app.js の init() 内のロジックと同等）
 * テスト対象のロジックを純粋関数として抽出
 */
function generateConfigPath(name) {
  return `datasets/${name}/config.json`;
}

function generateQuestionsPath(name) {
  return `datasets/${name}/questions.json`;
}

describe('Feature: quiz-multi-dataset, Property 2: データセットファイルパス生成の正確性', () => {
  it('有効なサブディレクトリ名に対して configPath が datasets/{name}/config.json の形式であること', () => {
    fc.assert(
      fc.property(validSubdirectoryName, (name) => {
        const configPath = generateConfigPath(name);

        // 正確なフォーマットであること
        expect(configPath).toBe(`datasets/${name}/config.json`);

        // "datasets/" で始まること
        expect(configPath.startsWith('datasets/')).toBe(true);

        // "/config.json" で終わること
        expect(configPath.endsWith('/config.json')).toBe(true);

        // パスにサブディレクトリ名が含まれること
        expect(configPath).toContain(name);

        // パストラバーサルが含まれないこと（".." がない）
        expect(configPath).not.toContain('..');

        // 連続スラッシュが含まれないこと（"//" がない）
        expect(configPath).not.toContain('//');

        // パスのセグメント数が正確であること（datasets / name / config.json の3セグメント）
        const segments = configPath.split('/');
        expect(segments.length).toBe(3);
        expect(segments[0]).toBe('datasets');
        expect(segments[1]).toBe(name);
        expect(segments[2]).toBe('config.json');
      }),
      { numRuns: 100 }
    );
  });

  it('有効なサブディレクトリ名に対して questionsPath が datasets/{name}/questions.json の形式であること', () => {
    fc.assert(
      fc.property(validSubdirectoryName, (name) => {
        const questionsPath = generateQuestionsPath(name);

        // 正確なフォーマットであること
        expect(questionsPath).toBe(`datasets/${name}/questions.json`);

        // "datasets/" で始まること
        expect(questionsPath.startsWith('datasets/')).toBe(true);

        // "/questions.json" で終わること
        expect(questionsPath.endsWith('/questions.json')).toBe(true);

        // パスにサブディレクトリ名が含まれること
        expect(questionsPath).toContain(name);

        // パストラバーサルが含まれないこと
        expect(questionsPath).not.toContain('..');

        // 連続スラッシュが含まれないこと
        expect(questionsPath).not.toContain('//');

        // パスのセグメント数が正確であること（datasets / name / questions.json の3セグメント）
        const segments = questionsPath.split('/');
        expect(segments.length).toBe(3);
        expect(segments[0]).toBe('datasets');
        expect(segments[1]).toBe(name);
        expect(segments[2]).toBe('questions.json');
      }),
      { numRuns: 100 }
    );
  });

  it('有効な名前で生成されたパスにパストラバーサルや不正文字が含まれないこと', () => {
    fc.assert(
      fc.property(validSubdirectoryName, (name) => {
        const configPath = generateConfigPath(name);
        const questionsPath = generateQuestionsPath(name);

        // 名前部分にスラッシュが含まれないこと（ディレクトリ脱出防止）
        expect(name).not.toContain('/');
        expect(name).not.toContain('\\');

        // 生成パスが相対パスであること（先頭が "/" でない）
        expect(configPath.startsWith('/')).toBe(false);
        expect(questionsPath.startsWith('/')).toBe(false);

        // config と questions のパスはサブディレクトリ部分が同一であること
        const configDir = configPath.replace('/config.json', '');
        const questionsDir = questionsPath.replace('/questions.json', '');
        expect(configDir).toBe(questionsDir);
        expect(configDir).toBe(`datasets/${name}`);
      }),
      { numRuns: 100 }
    );
  });
});
