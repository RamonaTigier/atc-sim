import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { readKeys } from "./scripts/save-keys.ts";

/** MIT requires the copyright notices in every copy, so a published build carries them too. The font license asks for the same. */
const projectLicense: Plugin = {
  name: "project-license",
  apply: "build",
  generateBundle() { this.emitFile({ type: "asset", fileName: "LICENSE.txt", source: readFileSync(new URL("../LICENSE", import.meta.url), "utf8") });
    this.emitFile({ type: "asset", fileName: "CAVEAT-OFL.txt", source: readFileSync(new URL("./src/fonts/caveat/OFL.txt", import.meta.url), "utf8") });
  },
};

export default defineConfig({
  plugins: [react(), projectLicense],
  // Key for saved game files. Without an own save-keys.json the game falls back to its public test key.
  define: { __SAVE_KEYS__: JSON.stringify(readKeys()) },
  // Only reachable from this computer. Use `npm run dev:lan` deliberately to test within your own network.
  server: { host: "localhost", port: 5173 },
  preview: { host: "localhost", port: 4173 },
  build: { target: "es2022", chunkSizeWarningLimit: 1200, license: { fileName: "THIRD-PARTY-LICENSES.md" } },
});
