'use client';

import { useActionState, useMemo, useState } from 'react';

import type { Dict } from '@/lib/i18n';
import { fill } from '@/lib/i18n';

import { buyVotes, type BuyState } from '../actions';

const PRESETS = [1, 5, 10, 20, 50, 100];

export function BuyForm({
  lang,
  nomineeId,
  price,
  max,
  t,
}: {
  lang: 'en' | 'fr';
  nomineeId: string;
  price: number;
  max: number;
  t: Dict['ballot'];
}) {
  const [state, action, pending] = useActionState<BuyState, FormData>(buyVotes, { status: 'idle' });
  const prev = state.status === 'error' ? state.values : {};
  const [votes, setVotes] = useState<number>(Number(prev.votes) || 10);
  const [custom, setCustom] = useState<string>(PRESETS.includes(votes) ? '' : String(votes));
  const nf = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB');
  const err = state.status === 'error' ? state.fields ?? {} : {};
  const valid = Number.isInteger(votes) && votes >= 1 && votes <= max;
  // One token per attempt: a double tap is dropped by the server instead of
  // opening two charges. A new token after each server reply.
  const token = useMemo(() => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : ''), [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <form key={state.status === 'error' ? state.n : 0} action={action} className="space-y-5" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {token && <input type="hidden" name="token" value={token} />}
      <input type="hidden" name="nominee_id" value={nomineeId} />
      <input type="hidden" name="votes" value={valid ? votes : ''} />

      {state.status === 'error' && state.message && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.message}
        </div>
      )}

      <div>
        <p className="field-label">{t.howMany}</p>
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.filter((p) => p <= max).map((p) => (
            <button
              key={p}
              type="button"
              className="chip"
              aria-pressed={custom === '' && votes === p}
              onClick={() => {
                setVotes(p);
                setCustom('');
              }}
            >
              {p}
            </button>
          ))}
        </div>
        <label className="mt-3 block">
          <span className="sr-only">{t.custom}</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            placeholder={t.custom}
            value={custom}
            onChange={(e) => {
              setCustom(e.target.value);
              setVotes(Math.floor(Number(e.target.value)) || 0);
            }}
            className="field"
            aria-invalid={err.votes ? true : undefined}
          />
        </label>
        {(err.votes || (custom !== '' && !valid)) && (
          <p className="field-error">{err.votes ?? fill(t.errors.votes, { max })}</p>
        )}
      </div>

      <div>
        <label htmlFor="phone" className="field-label">{t.phone} *</label>
        <input
          id="phone"
          name="phone"
          defaultValue={prev.phone ?? ''}
          inputMode="tel"
          autoComplete="tel"
          placeholder="6XX XX XX XX"
          maxLength={40}
          className="field"
          aria-invalid={err.phone ? true : undefined}
          required
        />
        {err.phone ? <p className="field-error">{err.phone}</p> : <p className="mt-1 text-xs text-muted">{t.phoneHint}</p>}
      </div>

      <div>
        <label htmlFor="name" className="field-label">{t.name}</label>
        <input id="name" name="name" defaultValue={prev.name ?? ''} autoComplete="name" maxLength={120} className="field" />
      </div>

      <div className="rounded-2xl bg-ink p-4 text-white">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-white/70">
            {t.total} · {nf.format(valid ? votes : 0)} × {nf.format(price)} FCFA
          </span>
          <span className="font-display text-2xl font-bold text-gold-light">
            {nf.format(valid ? votes * price : 0)} FCFA
          </span>
        </div>
        <p className="mt-1 text-xs text-white/50">{t.feeNote}</p>
      </div>

      <button type="submit" disabled={pending || !valid} className="btn btn-gold w-full !py-4 text-base">
        {pending ? t.redirecting : fill(t.pay, { amount: nf.format(valid ? votes * price : 0) })}
      </button>
      <p className="flex items-center justify-center gap-2 text-center text-xs text-muted">
        <span aria-hidden="true">🔒</span> {t.secure}
      </p>
    </form>
  );
}

