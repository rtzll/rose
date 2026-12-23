import { defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: 'rose',
    compatibilityDate: '2026-12-23',
    domains: ['rose.christianrotzoll.com'],
    workersDev: false,
    previewUrls: false,
  },
});
