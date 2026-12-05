import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="font-display text-6xl font-bold text-gold">404</p>
      <h1 className="mt-4 font-display text-2xl font-bold">Page not found · Page introuvable</h1>
      <Link href="/" className="btn btn-ink mt-8">ROTAS Excellence Awards</Link>
    </div>
  );
}

