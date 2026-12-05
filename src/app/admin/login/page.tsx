import { redirect } from 'next/navigation';

import { Mark } from '@/components/brand';
import { currentAdmin } from '@/lib/admin-auth';

import { LoginForm } from './login-form';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Sign in' };

export default async function LoginPage() {
  if (await currentAdmin()) redirect('/admin');
  return (
    <div className="hero-bg flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <div className="flex items-center gap-3">
          <Mark className="h-10 w-10" />
          <div>
            <p className="font-display text-lg font-bold">ROTAS Awards</p>
            <p className="text-xs uppercase tracking-widest text-muted">Administration</p>
          </div>
        </div>
        <LoginForm />
      </div>
    </div>
  );
}
