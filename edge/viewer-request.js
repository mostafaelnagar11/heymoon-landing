// CloudFront Function (runtime cloudfront-js-2.0), event type: viewer request.
// Attach it to the default behaviour (*) of the heymoon.ai distribution, not to /api/*.
//
// What it does, in order (the SEO brief, tasks 2, 3 and 5, and the slug rules):
//   1. Trailing slash: /en/ and /ar/pricing/ get a 301 to the same URL without it.
//   2. /ar on its own gets a 301 to /, so links build up on the root.
//   3. /creators gets a 301 to / (the page has no creators audience yet).
//   4. App routes (/dashboard, /results, the payment returns, the ad landing pages under /lp)
//      are the single-page app, served from /app.html as today.
//   5. A page path in capitals gets a 301 to its lowercase form.
//   6. UAE: a first-time visitor from a UAE IP who opens an Arabic page that has an English twin
//      gets a 302 to it, query string kept. Never from /en, never twice: the redirect sets hm_geo,
//      and the language switch sets hm_lang (src/kit/i18n.ts); either cookie stops it.
//   7. A known page is rewritten to its pre-rendered file (/en -> /en/index.html).
//   8. Anything else goes to S3 unchanged; a missing key comes back as 403/404, which the
//      distribution's custom error response turns into /404.html with status 404 (edge/README.md).
//
// The country comes from the CloudFront-Viewer-Country header, which only reaches a function when
// the behaviour's origin request policy includes it (edge/README.md). Without it, nobody is
// redirected, which is the safe failure.

// The pre-rendered pages. Rewritten by `bun run build` from src/pages.ts; do not edit by hand.
var PAGES = ["/","/en"]; // @generated

var APP_ROUTES = /^\/(dashboard|results|payment-success|payment-failure|lp)(\/|$)/i;
var FILE = /\.[a-z0-9]+$/i;
var GEO_COOKIE = "hm_geo";
var LANG_COOKIE = "hm_lang";

function query(qs) {
  var parts = [];
  for (var key in qs) {
    var item = qs[key];
    var values = item.multiValue ? item.multiValue : [item];
    for (var i = 0; i < values.length; i++) {
      var v = values[i].value;
      parts.push(v === "" ? key : key + "=" + v);
    }
  }
  return parts.length ? "?" + parts.join("&") : "";
}

function redirect(status, location, cookies) {
  var response = {
    statusCode: status,
    statusDescription: status === 301 ? "Moved Permanently" : "Found",
    headers: {
      location: { value: location },
      "cache-control": { value: status === 301 ? "public, max-age=86400" : "private, no-store" },
    },
  };
  if (cookies) response.cookies = cookies;
  return response;
}

function isPage(path) {
  return PAGES.indexOf(path) !== -1;
}

/** The English twin of an Arabic page: / -> /en, /ar/x -> /en/x; null when there is none. */
function englishOf(path) {
  var en = path === "/" ? "/en" : path.indexOf("/ar/") === 0 ? "/en/" + path.slice(4) : null;
  return en && isPage(en) ? en : null;
}

function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var qs = query(request.querystring);

  // 1. No trailing slash (the root keeps its one).
  if (uri.length > 1 && uri.charAt(uri.length - 1) === "/") {
    var trimmed = uri.replace(/\/+$/, "") || "/";
    // /ar/ goes straight to /, in one hop.
    return redirect(301, (trimmed.toLowerCase() === "/ar" ? "/" : trimmed) + qs);
  }

  // 2. /ar is the root; a page's own file name is not a second URL for it.
  if (uri.toLowerCase() === "/ar") return redirect(301, "/" + qs);
  if (/\/index\.html$/.test(uri)) return redirect(301, (uri.slice(0, -11) || "/") + qs);

  // 3. /creators, as the app did.
  if (uri === "/creators") return redirect(301, "/" + qs);

  // 4. The app keeps its own routes, any case (live ad URLs like /lp/ar/LP6 must keep working).
  if (APP_ROUTES.test(uri)) {
    request.uri = "/app.html";
    return request;
  }

  // Files (assets, icons, robots.txt, llms.txt, sitemap.xml) go to S3 as they are.
  if (FILE.test(uri)) return request;

  // 5. Lowercase page paths.
  var lower = uri.toLowerCase();
  if (lower !== uri && isPage(lower)) return redirect(301, lower + qs);

  if (isPage(uri)) {
    // 6. UAE visitors who never picked a language read English.
    var country = request.headers["cloudfront-viewer-country"];
    var cookies = request.cookies || {};
    if (country && country.value === "AE" && !cookies[GEO_COOKIE] && !cookies[LANG_COOKIE]) {
      var en = englishOf(uri);
      if (en) {
        var set = {};
        set[GEO_COOKIE] = { value: "1", attributes: "Path=/; Max-Age=31536000; SameSite=Lax; Secure" };
        return redirect(302, en + qs, set);
      }
    }
    // 7. The pre-rendered file.
    request.uri = uri === "/" ? "/index.html" : uri + "/index.html";
    return request;
  }

  // 8. Not a page: S3 answers 403/404, the distribution serves /404.html with a 404.
  return request;
}
