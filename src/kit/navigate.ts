/* The landing hands over to the app (the chat at /results, the dashboard sign-in)
   with a full page load: the app is its own deployment on the same domain. The
   ad-click parameters of this page ride along (SEO brief, task 12), so the app,
   and HubSpot behind it, see the same UTMs and click ids as the landing did. */
const CARRIED = /^(utm_[a-z_]+|gclid|gbraid|wbraid|fbclid|ttclid|sccid|msclkid|li_fat_id|hsa_[a-z_]+)$/;

/** `href` with this page's tracking parameters added (any it already has win). */
export function withTracking(href: string): string {
  if (typeof window === "undefined") return href;
  const here = new URLSearchParams(window.location.search);
  const url = new URL(href, window.location.origin);
  for (const [key, value] of here) {
    if (CARRIED.test(key) && !url.searchParams.has(key)) url.searchParams.set(key, value);
  }
  return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : url.toString();
}

/** In place of react-router's navigate: a full load of `href`, tracking kept. */
export function useNavigate(): (href: string) => void {
  return (href) => window.location.assign(withTracking(href));
}
