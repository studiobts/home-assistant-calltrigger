import { defineConfig } from "vite";

// Builds the panel and the icon set as ES modules served by the integration.
export default defineConfig({
  build: {
    lib: {
      entry: {
        "calltrigger-panel": "src/calltrigger-panel.ts",
        "calltrigger-icons": "src/calltrigger-icons.ts",
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    outDir: "../custom_components/calltrigger/frontend",
    emptyOutDir: true,
    target: "es2022",
    minify: true,
    sourcemap: false,
  },
});
