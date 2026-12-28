import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  // Component tests opt into jsdom with a `// @vitest-environment jsdom` docblock.
  test: { environment: "node" },
});
