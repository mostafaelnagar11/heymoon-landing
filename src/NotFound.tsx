/* The 404 page (dist/404.html), in both languages because the address that missed may be either.
   Static: it ships no JavaScript. CloudFront serves it with a real 404 status (edge/README.md). */
import { homeOf } from "./pages";

export function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-night-0 px-6 text-center text-white">
      <div className="flex max-w-md flex-col items-center gap-8">
        <p className="font-logo text-[28px] font-semibold tracking-tight">HeyMoon.AI</p>
        <section lang="ar" dir="rtl" className="flex flex-col gap-3">
          <h1 className="text-2xl font-semibold">الصفحة غير موجودة</h1>
          <p className="text-white/70">ربما تغيّر الرابط أو حُذفت الصفحة.</p>
          <a href={homeOf("ar")} className="font-medium text-brand-300 underline underline-offset-4">
            العودة إلى الصفحة الرئيسية
          </a>
        </section>
        <section lang="en" dir="ltr" className="flex flex-col gap-3">
          <h2 className="text-2xl font-semibold">Page not found</h2>
          <p className="text-white/70">The link may have changed, or the page was removed.</p>
          <a href={homeOf("en")} className="font-medium text-brand-300 underline underline-offset-4">
            Go to the English home page
          </a>
        </section>
      </div>
    </main>
  );
}
