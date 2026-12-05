import { queryOne } from '@/lib/db';

/**
 * Serves nominee photos stored in Postgres. Image ids are random UUIDs
 * and a replaced photo gets a new id, so responses are cached for a year.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response('Not found', { status: 404 });
  const img = await queryOne<{ mime: string; bytes: Buffer }>('select mime, bytes from images where id = $1', [id]);
  if (!img) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(img.bytes), {
    headers: {
      'content-type': img.mime,
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
    },
  });
}
