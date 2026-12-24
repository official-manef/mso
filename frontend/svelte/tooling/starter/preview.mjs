import { preview } from "vite";
import { requireDemo, starterHealth } from "./health.mjs";

requireDemo();
const server = await preview({
  // Only the built static demo and the health check. Never load cockpit proxy settings.
  configFile: false,
  envDir: false,
  build: { outDir: "build" },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true, cors: false },
  plugins: [{
    name: "mso-local-demo-health",
    configurePreviewServer(instance) {
      instance.middlewares.use(starterHealth());
    },
  }],
});
server.printUrls();
