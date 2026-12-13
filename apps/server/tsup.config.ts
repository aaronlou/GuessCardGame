import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node22",
  outDir: "dist",
  clean: true,
  sourcemap: false,
  // Shared runtime constants must travel with the server bundle: the workspace
  // package exports TypeScript source, which Node cannot load from a container.
  noExternal: ["@cibudayi/shared"],
});
