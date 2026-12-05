'use client';

import { useActionState } from 'react';

import type { Dict } from '@/lib/i18n';

import { submitNomination, type NominateState } from './actions';

interface Cat {
  id: number;
  label: string;
  award: string;
  group: string;
}

/**
 * The nomination slip. Laid out like a paper form: numbered sections,
 * a perforated edge, and the reference handed back like a counterfoil.
 */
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

  if (state.status === 'ok') {
    return (
      <div className="sheet torn relative p-8 text-center sm:p-12">
        <span className="stamp absolute right-6 top-6">✓</span>
        <p className="eyebrow text-forest">{t.successTitle}</p>
        <p className="mx-auto mt-4 max-w-md leading-relaxed text-ink-soft">{t.successBody}</p>
        <div className="mx-auto mt-8 inline-block border-y-2 border-dashed border-ink px-6 py-3">
          <p className="eyebrow text-muted">Ref.</p>
          <p className="num mt-1 font-mono text-2xl font-bold tracking-[0.2em]">{state.reference}</p>
        </div>
        <div className="mt-10">
          <a href={`/${lang}/nominate`} className="btn btn-line">{t.another}</a>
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
    <form key={state.status === 'error' ? state.n : 0} action={action} className="sheet perforated relative" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label>
      </div>

      <div className="flex items-center justify-between border-b border-ink px-6 py-3 sm:px-8">
        <span className="eyebrow">Rotas · {t.title}</span>
        <span className="num font-mono text-xs text-muted">Nº ______</span>
      </div>

      <div className="space-y-10 p-6 sm:p-8">
        {state.status === 'error' && state.message && (
          <div role="alert" className="border-l-4 border-clay bg-clay/10 px-4 py-3 text-sm font-medium text-clay">
            {state.message}
          </div>
        )}

        <fieldset className="space-y-5">
          <Legend n="A">{t.sectionNominee}</Legend>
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
            <textarea {...fieldProps('reason')} className="field min-h-40 leading-relaxed" maxLength={2000} required />
            <p className="mt-1.5 text-xs text-muted">{t.reasonHint}</p>
            <Err name="reason" />
          </div>
        </fieldset>

        <fieldset className="space-y-5">
          <Legend n="B">{t.sectionNominator}</Legend>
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
          <p className="text-xs leading-relaxed text-muted">{t.privacy}</p>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-dashed border-ink px-6 py-5 sm:px-8">
        <span className="hand text-2xl text-clay">{lang === 'fr' ? 'Merci de proposer !' : 'Thanks for putting a name forward!'}</span>
        <button type="submit" className="btn btn-ink" disabled={pending}>
          {pending ? t.submitting : `${t.submit} →`}
        </button>
      </div>
    </form>
  );
}

function Legend({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <legend className="mb-2 flex w-full items-baseline gap-3 border-b border-line pb-2">
      <span className="display text-3xl text-brass">{n}</span>
      <span className="text-sm font-bold uppercase tracking-[0.16em]">{children}</span>
    </legend>
  );
}
