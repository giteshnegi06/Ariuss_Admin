import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev, /api is proxied to the backend so the admin and API share an origin.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { "/api": process.env.API_PROXY || "http://localhost:4000" } },
  preview: { port: 5173, proxy: { "/api": process.env.API_PROXY || "http://localhost:4000" } },
});
