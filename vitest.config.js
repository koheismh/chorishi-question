import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // テスト環境をjsdomに設定（DOM操作のテストに必要）
    environment: 'jsdom',
    // テストファイルのパターン
    include: ['tests/**/*.{test,spec}.{js,ts}'],
    // プロパティテストのタイムアウト設定（長めに設定）
    testTimeout: 30000,
  },
});
