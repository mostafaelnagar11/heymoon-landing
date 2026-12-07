/* The landing's images, bundled by Vite from ./assets (hero posters, the ring of
   creator faces, platform marks). Paths read like the public/ URLs the prototype
   used, e.g. asset("/hero/poster-brands-960.webp"). */
const files = import.meta.glob<string>("./assets/**/*.{avif,webp,png}", {
  eager: true,
  query: "?url",
  import: "default",
});

export function asset(path: string): string {
  const url = files[`./assets${path}`];
  if (!url) throw new Error(`landing asset missing: ${path}`);
  return url;
}
