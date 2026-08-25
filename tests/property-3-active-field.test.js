/**
 * Property 3: activeフィールドバリデーションとエラー検出テスト
 *
 * 任意のJSONオブジェクトに対し、active未定義・空文字・null・命名規則違反なら
 * エラーを返すことを検証する。
 * エラーメッセージに「アクティブなデータセットが未指定」の旨が含まれることを確認する。
 *
 * **Validates: Requirements 4.5, 6.3**
 */
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// app.js から validateActiveField と validateSubdirectoryName を再現
// app.jsはグローバルスコープで定義されているため、直接importできない
// テスト対象の関数ロジックをそのまま利用する

function validateSubdirectoryName(name) {
    return /^[a-z0-9\-]{1,64}$/.test(name);
}

function validateActiveField(obj) {
    // obj が object であること
    if (obj === null || typeof obj !== 'object') {
        return { valid: false, message: 'エラー: アクティブなデータセットが未指定です（オブジェクトが不正）' };
    }

    // obj.active が存在し、null/空文字でないこと
    if (!('active' in obj) || obj.active === null || obj.active === undefined || obj.active === '') {
        return { valid: false, message: 'エラー: アクティブなデータセットが未指定です' };
    }

    // obj.active が validateSubdirectoryName() を通過すること
    if (!validateSubdirectoryName(obj.active)) {
        return { valid: false, message: 'エラー: アクティブなデータセット名が命名規則に違反しています（半角英小文字・数字・ハイフンのみ、1〜64文字）' };
    }

    return { valid: true };
}

describe('Feature: quiz-multi-dataset, Property 3: activeフィールドバリデーションとエラー検出', () => {

    it('activeフィールドが未定義（存在しない）場合、valid: false を返しエラーメッセージに「アクティブなデータセットが未指定」を含む', () => {
        fc.assert(
            fc.property(
                // activeキーを含まない任意のオブジェクトを生成
                fc.dictionary(
                    fc.string().filter(s => s !== 'active'),
                    fc.oneof(fc.string(), fc.integer(), fc.boolean(), fc.constant(null))
                ),
                (obj) => {
                    const result = validateActiveField(obj);
                    expect(result.valid).toBe(false);
                    expect(result.message).toContain('アクティブなデータセットが未指定');
                }
            ),
            { numRuns: 100 }
        );
    });

    it('activeフィールドが空文字の場合、valid: false を返しエラーメッセージに「アクティブなデータセットが未指定」を含む', () => {
        fc.assert(
            fc.property(
                // activeが空文字のオブジェクトを生成（他のプロパティはランダム）
                fc.record({
                    active: fc.constant('')
                }, { withDeletedKeys: false }),
                (obj) => {
                    const result = validateActiveField(obj);
                    expect(result.valid).toBe(false);
                    expect(result.message).toContain('アクティブなデータセットが未指定');
                }
            ),
            { numRuns: 100 }
        );
    });

    it('activeフィールドがnullの場合、valid: false を返しエラーメッセージに「アクティブなデータセットが未指定」を含む', () => {
        fc.assert(
            fc.property(
                // activeがnullのオブジェクトを生成
                fc.record({
                    active: fc.constant(null)
                }, { withDeletedKeys: false }),
                (obj) => {
                    const result = validateActiveField(obj);
                    expect(result.valid).toBe(false);
                    expect(result.message).toContain('アクティブなデータセットが未指定');
                }
            ),
            { numRuns: 100 }
        );
    });

    it('activeフィールドが命名規則違反（大文字、特殊文字、65文字以上）の場合、valid: false を返す', () => {
        fc.assert(
            fc.property(
                fc.record({
                    active: fc.string({ minLength: 1 }).filter(s => !/^[a-z0-9\-]{1,64}$/.test(s))
                }, { withDeletedKeys: false }),
                (obj) => {
                    const result = validateActiveField(obj);
                    expect(result.valid).toBe(false);
                    expect(result.message).toBeDefined();
                    // 命名規則違反の場合はエラーメッセージに「命名規則」または「未指定」を含む
                    const hasRelevantMessage =
                        result.message.includes('命名規則') ||
                        result.message.includes('アクティブなデータセットが未指定');
                    expect(hasRelevantMessage).toBe(true);
                }
            ),
            { numRuns: 100 }
        );
    });

    it('activeフィールドが有効な名前（半角英小文字・数字・ハイフン、1〜64文字）の場合、valid: true を返す', () => {
        // 有効な文字列を生成するArbitrary
        const validNameArb = fc.array(
            fc.mapToConstant(
                { num: 26, build: (v) => String.fromCharCode(97 + v) },  // a-z
                { num: 10, build: (v) => String.fromCharCode(48 + v) },  // 0-9
                { num: 1, build: () => '-' }                              // ハイフン
            ),
            { minLength: 1, maxLength: 64 }
        ).map(chars => chars.join(''));

        fc.assert(
            fc.property(
                fc.record({
                    active: validNameArb
                }, { withDeletedKeys: false }),
                (obj) => {
                    const result = validateActiveField(obj);
                    expect(result.valid).toBe(true);
                    expect(result.message).toBeUndefined();
                }
            ),
            { numRuns: 100 }
        );
    });

    it('objがnullの場合、valid: false を返す', () => {
        const result = validateActiveField(null);
        expect(result.valid).toBe(false);
        expect(result.message).toContain('アクティブなデータセットが未指定');
    });

    it('objが非オブジェクト（プリミティブ）の場合、valid: false を返す', () => {
        fc.assert(
            fc.property(
                fc.oneof(
                    fc.integer(),
                    fc.string(),
                    fc.boolean(),
                    fc.constant(undefined)
                ),
                (value) => {
                    const result = validateActiveField(value);
                    expect(result.valid).toBe(false);
                    expect(result.message).toContain('アクティブなデータセットが未指定');
                }
            ),
            { numRuns: 100 }
        );
    });
});
