import { defineConfig } from "vite";

// Builds the panel as a single ES module served by the integration.
export default defineConfig({
  build: {
    lib: {
      entry: "src/call-bridge-panel.ts",
      formats: ["es"],
      fileName: () => "call-bridge-panel.js",
    },
    outDir: "../custom_components/call_bridge/frontend",
    emptyOutDir: true,
    target: "es2022",
    minify: true,
    sourcemap: false,
  },
});
