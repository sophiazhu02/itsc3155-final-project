import { defineConfig } from "vitest/config";
import { testDatabaseUrl } from "./tests/global-setup.ts";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["./tests/global-setup.ts"],
    setupFiles: ["./tests/setup.ts"],
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl,
      SESSION_SECRET: "test-only-session-secret",
      // Blank so tests never reach the real bucket
      SUPABASE_URL: "",
      SUPABASE_SECRET_KEY: "",
      SUPABASE_BUCKET: "",
    },
  },
});