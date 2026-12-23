import type { Config } from "@react-router/dev/config";

import { prerenderPaths, questionBankPaths } from "./scripts/prerender-paths.ts";

export default {
  appDirectory: "app",
  // The private build with unreviewed texts never lands in the folder that is published.
  buildDirectory: process.env.VITE_SHOW_DRAFTS === "1" ? "build/drafts" : "build",
  // Static site: no server at runtime, every known page is pre-rendered to HTML.
  ssr: false,
  basename: process.env.BASE_PATH ?? "/",
  prerender: () => [...prerenderPaths(), ...questionBankPaths()],
} satisfies Config;
