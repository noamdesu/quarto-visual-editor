import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: true,
  use: { baseURL: 'http://localhost:4173' },
  // Built afresh, and apart from dist, which a Tauri build may be replacing.
  webServer: { command: 'npx vite build --outDir .verify/site && npx vite preview --outDir .verify/site --port 4173 --strictPort', url: 'http://localhost:4173' },
});
