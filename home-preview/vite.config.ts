import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import path from "node:path"

export default defineConfig({
  root: path.resolve(__dirname),
  base: "./",
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 8455,
    strictPort: true,
  },
  preview: {
    host: "0.0.0.0",
    port: 8455,
    strictPort: true,
  },
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
  },
})
