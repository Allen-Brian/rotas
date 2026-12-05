'use client';

import { useActionState, useRef } from 'react';

import type { Dict } from '@/lib/i18n';

import { submitNomination, type NominateState } from './actions';

interface Cat {
  id: number;
  label: string;
  award: string;
  group: string;
}

export function NominateForm({
  lang,
  t,
  groups,
}: {
  lang: 'en' | 'fr';
  t: Dict['nominate'];
  groups: { label: string; items: Cat[] }[];
}) {
  const [state, action, pending] = useActionState<NominateState, FormData>(submitNomination, { status: 'idle' });
  const formRef = useRef<HTMLFormElement>(null);

  if (state.status === 'ok') {
    return (
      <div className="card p-8 text-center sm:p-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600">✓</div>
        <h2 className="mt-5 font-display text-2xl font-bold">{t.successTitle}</h2>
        <p className="mx-auto mt-3 max-w-md text-muted">
          {t.successBody}
        </p>
        <p className="mt-4 inline-block rounded-xl bg-cream px-4 py-2 font-mono text-lg font-bold tracking-wider">
          {state.reference}
        </p>
        <div className="mt-8">
          <a href={`/${lang}/nominate`} className="btn btn-ink">{t.another}</a>
        </div>
      </div>
    );
  }

  const err = state.status === 'error' ? state.fields ?? {} : {};
  const values = state.status === 'error' ? state.values : {};
  const fieldProps = (name: string) => ({
    name,
    defaultValue: values[name] ?? '',
    id: name,
    'aria-invalid': err[name] ? true : undefined,
    'aria-describedby': err[name] ? `${name}-err` : undefined,
  });
  const Err = ({ name }: { name: string }) =>
    err[name] ? <p id={`${name}-err`} className="field-error">{err[name]}</p> : null;

  return (
    <form key={state.status === 'error' ? state.n : 0} ref={formRef} action={action} className="card space-y-8 p-6 sm:p-8" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
      </div>

      {state.status === 'error' && state.message && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.message}
        </div>
      )}

      <fieldset className="space-y-5">
        <legend className="mb-1 font-display text-xl font-bold">{t.sectionNominee}</legend>
        <div>
          <label htmlFor="category_id" className="field-label">{t.category} *</label>
          <select {...fieldProps('category_id')} className="field" required>
            <option value="" disabled>{t.chooseCategory}</option>
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.items.map((c) => (
                  <option key={c.id} value={c.id}>{c.label} · {c.award}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <Err name="category_id" />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="nominee_name" className="field-label">{t.nomineeName} *</label>
            <input {...fieldProps('nominee_name')} className="field" maxLength={160} required autoComplete="off" />
            <Err name="nominee_name" />
          </div>
          <div>
            <label htmlFor="nominee_organisation" className="field-label">{t.organisation}</label>
            <input {...fieldProps('nominee_organisation')} className="field" maxLength={160} />
          </div>
          <div>
            <label htmlFor="nominee_phone" className="field-label">{t.nomineePhone}</label>
            <input {...fieldProps('nominee_phone')} className="field" inputMode="tel" maxLength={40} placeholder="6XX XX XX XX" />
            <Err name="nominee_phone" />
          </div>
          <div>
            <label htmlFor="nominee_email" className="field-label">{t.nomineeEmail}</label>
            <input {...fieldProps('nominee_email')} type="email" className="field" maxLength={200} />
            <Err name="nominee_email" />
          </div>
        </div>
        <div>
          <label htmlFor="reason" className="field-label">{t.reason} *</label>
          <textarea {...fieldProps('reason')} className="field min-h-36" maxLength={2000} required />
          <p className="mt-1 text-xs text-muted">{t.reasonHint}</p>
          <Err name="reason" />
        </div>
      </fieldset>

      <fieldset className="space-y-5 border-t border-line pt-8">
        <legend className="mb-1 font-display text-xl font-bold">{t.sectionNominator}</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="nominator_name" className="field-label">{t.yourName} *</label>
            <input {...fieldProps('nominator_name')} className="field" maxLength={160} autoComplete="name" required />
            <Err name="nominator_name" />
          </div>
          <div>
            <label htmlFor="nominator_phone" className="field-label">{t.yourPhone} *</label>
            <input {...fieldProps('nominator_phone')} className="field" inputMode="tel" autoComplete="tel" maxLength={40} placeholder="6XX XX XX XX" required />
            <Err name="nominator_phone" />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="nominator_email" className="field-label">{t.yourEmail}</label>
            <input {...fieldProps('nominator_email')} type="email" className="field" autoComplete="email" maxLength={200} />
            <Err name="nominator_email" />
          </div>
        </div>
        <p className="text-xs text-muted">{t.privacy}</p>
      </fieldset>

      <button type="submit" className="btn btn-gold w-full sm:w-auto" disabled={pending}>
        {pending ? t.submitting : t.submit}
      </button>
    </form>
  );
}

