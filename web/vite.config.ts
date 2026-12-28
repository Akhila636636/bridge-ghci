import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// BRIDGE_BASE lets the static build live under a path, as GitHub Pages needs.
export default defineConfig({
  base: process.env.BRIDGE_BASE ?? "/",
  plugins: [react()],
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
  build: { target: "es2020", assetsInlineLimit: 0 },
});
