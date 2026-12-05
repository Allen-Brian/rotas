import 'server-only';

import { headers } from 'next/headers';

/**
 * Public origin of the site, no trailing slash.
 * SITE_URL if set (custom domain), else Netlify's own `URL`, else the
 * request's host. Nothing needs configuring for a first deploy.
 */
export async function siteUrl(): Promise<string> {
  const fixed = process.env.SITE_URL?.trim() || process.env.URL?.trim();
  if (fixed) return fixed.replace(/[./]+$/, '');
  try {
    const h = await headers();
    const host = h.get('x-forwarded-host') ?? h.get('host');
    if (host) return `${h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
  } catch {
    /* outside a request */
  }
  return 'http://localhost:3010';
}
