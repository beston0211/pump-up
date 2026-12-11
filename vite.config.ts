import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// One dev server runs both the React app and the Worker (in workerd, with local D1).
export default defineConfig({
  plugins: [react(), cloudflare()],
  // One bundle keeps the offline app shell simple (the service worker precaches it all).
  build: { chunkSizeWarningLimit: 1000 },
});
