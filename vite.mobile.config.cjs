const path = require("node:path");
const { defineConfig } = require("vite");

module.exports = defineConfig({
  base: "./",
  build: {
    outDir: "mobile-dist",
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, "mobile.html")
    }
  }
});
