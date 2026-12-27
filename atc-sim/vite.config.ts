import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Only reachable from this computer. Use `npm run dev:lan` deliberately to test within your own network.
  server: { host: "localhost", port: 5173 },
  preview: { host: "localhost", port: 4173 },
  build: { target: "es2022", chunkSizeWarningLimit: 1200 },
});
