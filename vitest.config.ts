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
    setupFiles: ["./vitest.setup.ts"],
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
        "src/lib/remixer.ts",
        "src/lib/remixer-async.ts",
        "src/lib/downloader.ts",
        "src/lib/job-queue.ts",
        "src/lib/remix-worker.ts",
        "src/lib/cleanup.ts",
        "src/lib/analytics/sync.ts",
        "src/app/api/clients/route.ts",
        "src/app/api/clients/[id]/route.ts",
        "src/app/api/cron/process-jobs/route.ts",
        "src/app/api/jobs/[id]/route.ts",
        "src/app/api/media/[...path]/route.ts",
      ],
      exclude: [
        "src/generated/**",
        "src/**/*.test.ts",
        "src/**/*.test.tsx",
        "src/**/__tests__/**",
        "src/**/__test_utils__/**",
        // Ejecuta en worker_threads: v8 coverage no lo instrumenta desde el thread principal.
        "src/lib/remix-worker-impl.ts",
      ],
      thresholds: {
        lines: 58,
        functions: 52,
        statements: 57,
        branches: 44,
      },
    },
  },
})
