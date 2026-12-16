import path from "node:path";
import babel from "@rolldown/plugin-babel";
import tailwindcss from "@tailwindcss/vite";
import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const src = (p: string) => path.resolve(import.meta.dirname, "src", p);

/* The landing was written inside the HeyMoon monorepo against two internal packages
   (@heymoon/web-kit and @moontech-org/tool-web-core). This repo carries the few modules it
   uses in src/kit/, under the same import names, so src/site/ stays as it is in the monorepo. */
const kit = [
  { find: "@heymoon/web-kit/i18n", replacement: src("kit/i18n.ts") },
  { find: "@heymoon/web-kit/routes", replacement: src("kit/routes.ts") },
  { find: "@heymoon/web-kit/visitor", replacement: src("kit/visitor/index.ts") },
  { find: "@heymoon/web-kit/api/session", replacement: src("kit/api/index.ts") },
  { find: "@heymoon/web-kit/ui/language-button", replacement: src("kit/language-button.tsx") },
  { find: "@heymoon/web-kit/navigate", replacement: src("kit/navigate.ts") },
  { find: "@moontech-org/tool-web-core/toast", replacement: src("kit/toast.ts") },
  { find: "@moontech-org/tool-web-core/ui/icon", replacement: src("kit/icon.tsx") },
];

/* In dev the BFF (the HeyMoon backend, run from the monorepo) answers /api through Vite, as
   CloudFront does in production. Without it the page still renders; the field shows its error toast. */
const bff = process.env.BFF_DEV_URL || "http://localhost:3001";

export default defineConfig(({ isSsrBuild }) => ({
  /* BASE=/heymoon-landing/ builds the prototype for GitHub Pages; heymoon.ai is served from the root. */
  base: process.env.BASE || "/",
  plugins: [
    babel({ include: /\.[jt]sx?$/, exclude: /node_modules/, presets: [reactCompilerPreset()] }),
    react(),
    tailwindcss(),
  ],
  resolve: { alias: kit },
  build: {
    outDir: isSsrBuild ? ".ssr" : "dist",
    // Modern browsers only (the SEO brief, task 11): no legacy transforms or polyfills.
    target: "es2022",
    // Source maps are built for error tracking but never linked from the shipped files.
    sourcemap: isSsrBuild ? false : "hidden",
    manifest: !isSsrBuild,
    // Hashed files go to /assets/, which CloudFront serves as immutable (edge/README.md).
    assetsDir: "assets",
  },
  ssr: {
    // Bundled into the server build, so the prerender needs no node_modules resolution tricks.
    noExternal: true,
  },
  server: {
    port: 5180,
    proxy: { "/api": { target: bff, changeOrigin: true } },
  },
}));
