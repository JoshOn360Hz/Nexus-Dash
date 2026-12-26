import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    watch: { ignored: ["**/.media/**", "**/*.sqlite*"] },
    fs: {
      deny: [
        "**/.media/**",
        ".env",
        ".env.*",
        "*.{crt,pem,key}",
        "**/.git/**",
        "**/*.sqlite*",
      ],
    },
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: "http://127.0.0.1:4280", ws: true } },
  },
});
