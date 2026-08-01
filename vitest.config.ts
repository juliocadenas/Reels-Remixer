import { defineConfig } from "vitest/config"
import path from "path"

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    exclude: ["node_modules", ".next", "src/generated"],
    coverage: {
      provider: "v8",
      reporter: ["text", "text-summary", "html"],
      include: [
        "src/lib/schemas.ts",
        "src/lib/utils.ts",
        "src/lib/client-utils.ts",
        "src/lib/remix-args.ts",
        "src/lib/platforms.ts",
        "src/lib/rate-limiter.ts",
        "src/lib/crypto.ts",
        "src/lib/copy-templates.ts",
        "src/lib/types.ts",
        "src/app/api/clients/route.ts",
        "src/app/api/clients/[id]/route.ts",
      ],
      exclude: [
        "src/generated/**",
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
        "src/**/__tests__/**",
        "src/**/__test_utils__/**",
      ],
      thresholds: {
        lines: 60,
        functions: 55,
        statements: 60,
        branches: 50,
      },
    },
  },
})
