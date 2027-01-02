import { defineConfig } from 'vitest/config';

/** Unit tests that start Quarto or Pandoc. */
const QUARTO = ['direction-filter', 'edited-render', 'fuzz', 'language', 'marks-fuzz', 'nested-fuzz'].map((name) => `tests/unit/${name}.test.ts`);

export default defineConfig({
  clearScreen: false,
  server: { port: 1420, strictPort: true, watch: { ignored: ['**/src-tauri/**', '**/target/**'] } },
  build: { target: 'es2022', assetsInlineLimit: 0 },
  test: {
    // One group after the other: the programs that the second one starts would hold up the tests of the first that measure time.
    projects: [
      { test: { name: 'alone', include: ['tests/unit/**/*.test.ts'], exclude: QUARTO, sequence: { groupOrder: 0 } } },
      // Starting Quarto can take longer than the usual 5 seconds while Rust compiles beside it.
      { test: { name: 'quarto', include: QUARTO, testTimeout: 120_000, sequence: { groupOrder: 1 } } },
    ],
  },
});
