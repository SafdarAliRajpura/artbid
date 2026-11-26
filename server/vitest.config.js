import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.js'],
    fileParallelism: false, // one in-memory MongoDB per file, run files one by one
    testTimeout: 30_000,
    hookTimeout: 180_000, // first run downloads a MongoDB binary
    env: {
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/unused-in-tests',
      JWT_SECRET: 'test-secret-that-is-definitely-longer-than-32-characters',
      ANTI_SNIPE_SECONDS: '60',
      STORAGE_DRIVER: 'local',
      SMTP_URL: '',
    },
  },
});
