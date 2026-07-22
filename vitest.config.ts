import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        setupFiles: ['./src/tests/setup.ts'],
        fileParallelism: false, // Prevent multiple tests from colliding in the in-memory DB
        globals: true, // Optional, allows using describe/it/expect without importing
    },
});
