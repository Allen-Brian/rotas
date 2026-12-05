import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <p className="display text-[9rem] leading-none text-brass">404</p>
      <h1 className="mt-4 text-sm font-bold uppercase tracking-[0.16em]">Page not found · Page introuvable</h1>
      <p className="hand mt-3 text-2xl text-clay">this seat is empty</p>
      <Link href="/" className="btn btn-ink mt-10">ROTAS Excellence Awards →</Link>
    </div>
  );
}
