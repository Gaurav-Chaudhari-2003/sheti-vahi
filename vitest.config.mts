import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": new URL("./src", import.meta.url).pathname } },
  test: { include: [process.env.CLOUD ? "tests/cloud/**/*.test.ts" : "tests/unit/**/*.test.ts"] },
});
