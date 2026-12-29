import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import legacy from "@vitejs/plugin-legacy"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { legacyCssFallback } from "./scripts/legacy-css.ts"

export default defineConfig({
  base: process.env.GITHUB_PAGES === "true" ? "/guitar/" : "/",
  plugins: [
    react(),
    tailwindcss(),
    legacy({
      targets: ["chrome >= 63", "safari >= 11", "ios >= 11"],
      additionalLegacyPolyfills: [
        "core-js/proposals/global-this",
        "core-js/actual/array/at",
        "core-js/actual/string/at",
        "core-js/actual/promise/all-settled",
        "core-js/actual/queue-microtask",
      ],
    }),
    legacyCssFallback(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    host: "127.0.0.1",
    allowedHosts: true,
  },
  preview: {
    host: "127.0.0.1",
    allowedHosts: true,
  },
  build: {
    cssMinify: false,
  },
})
