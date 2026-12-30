import { existsSync } from "node:fs";
import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  define: {
    __FANFAN_INSTALLED__: JSON.stringify(["glb", "webp"].every(ext =>
      existsSync(new URL(`./public/models/fanfan.${ext}`, import.meta.url)))),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three", "three/addons/loaders/GLTFLoader.js"],
        },
      },
    },
  },
});
