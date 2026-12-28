import { fileURLToPath, URL } from "node:url";
import { resolve } from "path";

import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import tailwindcss from "@tailwindcss/vite";

const dst = resolve(import.meta.dirname, "dist");
const host = "localhost";
const port = 3000;

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    host,
    port,
    strictPort: true,
    open: false,
    watch: {
      usePolling: true,
      disableGlobbing: false,
      // node_modules is ignored by default
      ignored: [".pnpm-store", "coverage", "dist", "test"],
    },
  },
  resolve: {
    alias: {
      src: fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    outDir: dst,
    manifest: true,
    emptyOutDir: true,
    target: "esnext",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "vue-vendor", test: /node_modules[\\/](vue|vue-router)[\\/]/ },
            { name: "primevue", test: /node_modules[\\/]primevue[\\/]/ },
            { name: "query", test: /node_modules[\\/]@tanstack[\\/]/ },
            { name: "supabase", test: /node_modules[\\/]@supabase[\\/]/ },
            { name: "axios", test: /node_modules[\\/]axios[\\/]/ },
          ],
        },
      },
    },
  },
});
