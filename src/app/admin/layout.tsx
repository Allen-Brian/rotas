import type { Metadata } from 'next';

import '../globals.css';

export const metadata: Metadata = {
  title: { default: 'Admin · ROTAS Awards', template: '%s · ROTAS Admin' },
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50">{children}</body>
    </html>
  );
}
