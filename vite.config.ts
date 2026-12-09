import { defineConfig } from "vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { viteStaticCopy } from "vite-plugin-static-copy";
import fs from "node:fs";
import path from "node:path";

function ensureSiyuanAssetsPlugin() {
  return {
    name: "ensure-siyuan-assets",
    closeBundle() {
      const distDir = path.resolve("dist");
      if (!fs.existsSync(distDir)) return;
      const cssFile = path.join(distDir, "index.css");
      const styleCss = path.join(distDir, "style.css");
      if (!fs.existsSync(cssFile) && fs.existsSync(styleCss)) {
        fs.renameSync(styleCss, cssFile);
      }
    },
  };
}

export default defineConfig({
  plugins: [
    svelte(),
    ...(process.env.VITEST
      ? []
      : [
          viteStaticCopy({
            targets: [
              { src: "plugin.json", dest: "./" },
              { src: "icon.png", dest: "./" },
              { src: "preview.png", dest: "./" },
              { src: "README.md", dest: "./" },
              { src: "README_zh_CN.md", dest: "./" },
              { src: "README_en.md", dest: "./" },
            ],
          }),
          ensureSiyuanAssetsPlugin(),
        ]),
  ],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    minify: true,
    sourcemap: false,
    cssCodeSplit: false,
    lib: {
      entry: path.resolve("src/index.ts"),
      formats: ["cjs"],
      fileName: () => "index.js",
    },
    rollupOptions: {
      external: ["siyuan"],
      output: {
        entryFileNames: "index.js",
        assetFileNames: (assetInfo) => {
          if (assetInfo.names?.some((n) => n.endsWith(".css")) || assetInfo.name?.endsWith(".css")) {
            return "index.css";
          }
          return "[name][extname]";
        },
      },
    },
  },
});
