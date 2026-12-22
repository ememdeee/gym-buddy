import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import pkg from "./package.json" with { type: "json" };

export default defineConfig({
  base: "/gym-buddy/",
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icons/apple-touch-icon.png", "icons/favicon.png"],
      manifest: {
        name: "Gym Buddy",
        short_name: "Gym Buddy",
        description: "Coach latihan Push / Pull / Leg yang jalan offline",
        lang: "id",
        start_url: "/gym-buddy/",
        scope: "/gym-buddy/",
        display: "standalone",
        orientation: "portrait",
        background_color: "#F5F5F3",
        theme_color: "#F5F5F3",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,png,svg,webp,woff2,bin}"],
        navigateFallback: "/gym-buddy/index.html",
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 800 },
  test: {
    environment: "node",
  },
});
