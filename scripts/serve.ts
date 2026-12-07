/* A local stand-in for CloudFront + S3, to check the build before it ships:
   every request goes through the real edge function (edge/viewer-request.js), then is served from
   dist/ with the cache headers production uses (edge/README.md). A missing file gets /404.html
   with a 404, as the distribution's custom error response does.

     bun run preview                      http://localhost:4173
     COUNTRY=AE bun run preview           as a visitor from the UAE
     MOCK_API=1 bun run preview           answers /api/session with a fake session, to test the hand-off

   App routes (/dashboard, /results, /lp/...) belong to the monorepo's app; here they show a
   placeholder page that prints the URL it was given, so the hand-off's query string can be checked. */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dist = path.join(root, "dist");
const handler = new Function(`${readFileSync(path.join(root, "edge/viewer-request.js"), "utf8")}; return handler;`)() as (
  event: unknown,
) => EdgeResult;

interface EdgeResponse {
  statusCode: number;
  headers: Record<string, { value: string }>;
  cookies?: Record<string, { value: string; attributes?: string }>;
}
interface EdgeRequest {
  uri: string;
}
type EdgeResult = EdgeResponse | EdgeRequest;

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".woff2": "font/woff2",
};

function cacheControl(file: string): string {
  if (file.startsWith("/assets/")) return "public, max-age=31536000, immutable";
  if (file.endsWith(".html")) return "public, max-age=0, must-revalidate";
  return "public, max-age=3600";
}

/** Text is sent compressed, as CloudFront does with "Compress objects automatically" on. */
const COMPRESSIBLE = /\.(html|js|css|json|webmanifest|txt|xml|svg)$/;

function serveFile(req: Request, file: string, status = 200): Response {
  const full = path.join(dist, file);
  let body: Buffer = readFileSync(full);
  const headers: Record<string, string> = {
    "content-type": TYPES[path.extname(file)] ?? "application/octet-stream",
    "cache-control": status === 404 ? "public, max-age=60" : cacheControl(file),
    vary: "accept-encoding",
  };
  if (COMPRESSIBLE.test(file) && /\bgzip\b/.test(req.headers.get("accept-encoding") ?? "")) {
    body = Buffer.from(Bun.gzipSync(new Uint8Array(body)));
    headers["content-encoding"] = "gzip";
  }
  return new Response(new Uint8Array(body), { status, headers });
}

function event(req: Request) {
  const url = new URL(req.url);
  const querystring: Record<string, { value: string; multiValue?: { value: string }[] }> = {};
  for (const [key, value] of url.searchParams) {
    const encoded = encodeURIComponent(value);
    const prev = querystring[key];
    if (!prev) querystring[key] = { value: encoded };
    else prev.multiValue = [...(prev.multiValue ?? [{ value: prev.value }]), { value: encoded }];
  }
  const cookies: Record<string, { value: string }> = {};
  for (const part of (req.headers.get("cookie") ?? "").split(/;\s*/)) {
    const [k, ...v] = part.split("=");
    if (k) cookies[k] = { value: v.join("=") };
  }
  const headers: Record<string, { value: string }> = {};
  const country = req.headers.get("x-country") ?? process.env.COUNTRY;
  if (country) headers["cloudfront-viewer-country"] = { value: country };
  return { request: { method: req.method, uri: decodeURIComponent(url.pathname), querystring, headers, cookies } };
}

const port = Number(process.env.PORT ?? 4173);
Bun.serve({
  port,
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/")) {
      if (process.env.MOCK_API && url.pathname === "/api/session" && req.method === "POST") {
        return Response.json({ sessionId: "local-test-session" });
      }
      if (process.env.MOCK_API && url.pathname === "/api/session/current") return Response.json({ current: null });
      if (process.env.MOCK_API) return Response.json({ ok: true });
      return Response.json({ error: "no BFF in local preview (set MOCK_API=1)" }, { status: 503 });
    }
    const result = handler(event(req));
    if ("statusCode" in result) {
      const headers = new Headers();
      for (const [k, v] of Object.entries(result.headers)) headers.set(k, v.value);
      for (const [k, v] of Object.entries(result.cookies ?? {})) {
        headers.append("set-cookie", `${k}=${v.value}${v.attributes ? `; ${v.attributes}` : ""}`.replace("; Secure", ""));
      }
      return new Response(null, { status: result.statusCode, headers });
    }
    if (result.uri === "/app.html") {
      return new Response(
        `<!doctype html><meta charset="utf-8"><title>App route</title><body style="font:16px system-ui;padding:40px"><h1>App route</h1><p>Served by the monorepo's app in production.</p><p id="url"></p><script>document.getElementById("url").textContent=location.href</script>`,
        { headers: { "content-type": "text/html; charset=utf-8" } },
      );
    }
    const full = path.join(dist, result.uri);
    if (full.startsWith(dist) && existsSync(full) && statSync(full).isFile()) return serveFile(req, result.uri);
    return serveFile(req, "/404.html", 404);
  },
});
console.log(`heymoon-landing preview on http://localhost:${port}`);
