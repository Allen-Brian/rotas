// Netlify scheduled function (schedule in netlify.toml): every 5 minutes,
// asks the app to re-check unconfirmed payments with Tranzak. Covers voters
// who closed the page and notifications that never arrived.
export default async () => {
  const base = process.env.SITE_URL || process.env.URL;
  if (!base) return new Response('no site URL', { status: 500 });
  const res = await fetch(`${base.replace(/\/+$/, '')}/api/reconcile`, { method: 'POST' });
  console.log('reconcile', res.status, await res.text());
  return new Response('ok');
};
