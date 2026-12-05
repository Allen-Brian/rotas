import { NextResponse, type NextRequest } from 'next/server';

/**
 * Sends visitors without a language prefix to /en or /fr: their saved
 * choice first, then the browser's preference, then English.
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const saved = req.cookies.get('lang')?.value;
  const preferred = req.headers.get('accept-language')?.toLowerCase() ?? '';
  const lang = saved === 'fr' || saved === 'en' ? saved : preferred.startsWith('fr') ? 'fr' : 'en';

  const url = req.nextUrl.clone();
  url.pathname = `/${lang}${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Everything except already-prefixed pages, admin, API, dev tools and static files.
  matcher: ['/((?!(?:en|fr|admin|api|dev)(?:/|$)|_next/|favicon.ico|robots.txt|.*\\..*).*)'],
};
