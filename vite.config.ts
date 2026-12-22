/// <reference types="vitest/config" />
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

/** GitHub Pages serves a project site from "/<repo>/"; set BASE_PATH for that. */
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  // The published site must carry the licences of the libraries and fonts inside it (MIT, ISC, OFL).
  build: { license: { fileName: "third-party-licenses.md" } },
  plugins: process.env.VITEST ? [] : [reactRouter()],
  resolve: { tsconfigPaths: true },
  server: {
    host: "0.0.0.0",
    port: 5173,
    allowedHosts: [".e2b.app"],
    // Build and test output must not reload the development page.
    watch: { ignored: ["**/build/**", "**/test-results/**", "**/playwright-report/**"] },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
