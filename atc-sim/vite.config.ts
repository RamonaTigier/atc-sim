import { readFileSync } from "node:fs";
import { join } from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { PRIVATE_FOLDER, readPrivateAirports } from "./scripts/private-airports.ts";
import { readKeys } from "./scripts/save-keys.ts";

/** MIT requires the copyright notices in every copy, so a published build carries them too. The font license asks for the same. */
const projectLicense: Plugin = {
  name: "project-license",
  apply: "build",
  generateBundle() { this.emitFile({ type: "asset", fileName: "LICENSE.txt", source: readFileSync(new URL("../LICENSE", import.meta.url), "utf8") });
    this.emitFile({ type: "asset", fileName: "CAVEAT-OFL.txt", source: readFileSync(new URL("./src/fonts/caveat/OFL.txt", import.meta.url), "utf8") });
  },
};

/**
 * Private airports become part of every local build and release. Their data is under the ODbL, so a build also carries the
 * files themselves and their license. `--mode public` leaves them out, a checkout without the folder has none anyway.
 */
const privateData = (ids: string[]): Plugin => ({
  name: "private-airports",
  apply: "build",
  generateBundle() {
    if (!ids.length) return;
    this.emitFile({ type: "asset", fileName: "airport-data/LICENSE.md", source: readFileSync(join(PRIVATE_FOLDER, "LICENSE.md"), "utf8") });
    for (const id of ids) this.emitFile({ type: "asset", fileName: `airport-data/${id}.json`, source: readFileSync(join(PRIVATE_FOLDER, id, "airport.json"), "utf8") });
  },
});

export default defineConfig(({ mode, command }) => {
  const airports = mode === "public" ? [] : readPrivateAirports(), ids = airports.map(({ airport }) => airport.id);
  if (command === "build") console.log(ids.length ? `Private Flugplätze im Build: ${ids.join(", ").toUpperCase()}` : "Nur öffentliche Flugplätze im Build");
  return {
  plugins: [react(), projectLicense, privateData(ids)],
  // Key for saved game files. Without an own save-keys.json the game falls back to its public test key.
  define: { __SAVE_KEYS__: JSON.stringify(readKeys()), "globalThis.__PRIVATE_AIRPORTS__": JSON.stringify(airports) },
  // Only reachable from this computer. Use `npm run dev:lan` deliberately to test within your own network.
  server: { host: "localhost", port: 5173 },
  preview: { host: "localhost", port: 4173 },
  build: { target: "es2022", chunkSizeWarningLimit: 1200, license: { fileName: "THIRD-PARTY-LICENSES.md" } },
  };
});
