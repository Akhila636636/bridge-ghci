import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/** Writes sw.js with the exact files of this build, so the whole app opens offline after one visit. */
function offline(): Plugin {
  return {
    name: "bridge-offline",
    apply: "build",
    // After Vite has dropped the empty files it makes for styles.
    enforce: "post",
    generateBundle(_, bundle) {
      // Fonts for scripts Bridge never shows (Vietnamese, Cyrillic, Greek) are left on the server.
      const built = Object.keys(bundle).filter((file) => !/\.woff2$/.test(file) || /telugu|latin-(?!ext)/.test(file));
      const files = [...built.filter((f) => !f.endsWith(".html")), "index.html", "icon.svg", "manifest.webmanifest", "packs/sound.json", "study.json"];
      const hash = createHash("sha256").update(files.join());
      for (const extra of ["packs/sound.json", "study.json"]) hash.update(readFileSync(`public/${extra}`));
      const source = readFileSync("src/sw.js", "utf8").replace("__FILES__", JSON.stringify(files)).replace("__VERSION__", hash.digest("hex").slice(0, 12));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

// BRIDGE_BASE lets the static build live under a path, as GitHub Pages needs.
export default defineConfig({
  base: process.env.BRIDGE_BASE ?? "/",
  plugins: [react(), offline()],
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
  test: { include: ["src/**/*.test.ts"] },
  preview: { proxy: {} },
  build: { target: "es2022", assetsInlineLimit: 0 },
});
