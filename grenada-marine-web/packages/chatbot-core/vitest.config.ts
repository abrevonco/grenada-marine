import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    // Integration files share one database.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
