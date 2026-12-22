import type { Config } from "@react-router/dev/config";

import { prerenderPaths } from "./scripts/prerender-paths.ts";

export default {
  appDirectory: "app",
  // Static site: no server at runtime, every known page is pre-rendered to HTML.
  ssr: false,
  basename: process.env.BASE_PATH ?? "/",
  prerender: () => prerenderPaths(),
} satisfies Config;
