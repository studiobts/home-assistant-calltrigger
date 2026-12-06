import { defineConfig } from "vite";

// Builds the panel as a single ES module served by the integration.
export default defineConfig({
  build: {
    lib: {
      entry: "src/calltrigger-panel.ts",
      formats: ["es"],
      fileName: () => "calltrigger-panel.js",
    },
    outDir: "../custom_components/calltrigger/frontend",
    emptyOutDir: true,
    target: "es2022",
    minify: true,
    sourcemap: false,
  },
});
