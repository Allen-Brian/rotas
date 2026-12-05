'use client';

import { useActionState, useMemo, useState } from 'react';

import type { Dict } from '@/lib/i18n';
import { fill } from '@/lib/i18n';

import { buyVotes, type BuyState } from '../actions';

const PRESETS = [1, 5, 10, 20, 50, 100];

/**
 * The vote ticket: a stepper for the count, quick chips, phone, and a
 * running total. A fresh client token per attempt lets the server drop a
 * double-tap instead of opening two charges.
 */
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
  // New token each time the action returns, so a retry after an error is a new attempt.
  const token = useMemo(() => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : ''), [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const nf = new Intl.NumberFormat(lang === 'fr' ? 'fr-FR' : 'en-GB');
  const err = state.status === 'error' ? state.fields ?? {} : {};
  const valid = Number.isInteger(votes) && votes >= 1 && votes <= max;
  const clamp = (v: number) => Math.max(1, Math.min(max, v));

  return (
    <form key={state.status === 'error' ? state.n : 0} action={action} className="space-y-6" noValidate>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="nominee_id" value={nomineeId} />
      <input type="hidden" name="votes" value={valid ? votes : ''} />
      {token && <input type="hidden" name="token" value={token} />}

      {state.status === 'error' && state.message && (
        <div role="alert" className="border-l-4 border-clay bg-clay/10 px-4 py-3 text-sm font-medium text-clay">
          {state.message}
        </div>
      )}

      <div>
        <p className="field-label">{t.howMany}</p>
        <div className="flex items-stretch border-[1.5px] border-ink bg-card">
          <button
            type="button"
            aria-label={t.less}
            onClick={() => setVotes((v) => clamp((Number.isFinite(v) ? v : 1) - 1))}
            className="w-14 shrink-0 border-r-[1.5px] border-ink text-2xl font-bold hover:bg-paper-deep"
          >
            −
          </button>
          <label className="flex-1">
            <span className="sr-only">{t.custom}</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={max}
              value={Number.isFinite(votes) && votes > 0 ? votes : ''}
              onChange={(e) => setVotes(Math.floor(Number(e.target.value)) || 0)}
              className="display num h-full w-full bg-transparent py-2 text-center text-5xl outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              aria-invalid={err.votes || !valid ? true : undefined}
            />
          </label>
          <button
            type="button"
            aria-label={t.more}
            onClick={() => setVotes((v) => clamp((Number.isFinite(v) ? v : 0) + 1))}
            className="w-14 shrink-0 border-l-[1.5px] border-ink text-2xl font-bold hover:bg-paper-deep"
          >
            +
          </button>
        </div>
        <div className="mt-2 grid grid-cols-6 gap-1.5">
          {PRESETS.filter((p) => p <= max).map((p) => (
            <button key={p} type="button" className="chip !text-base" aria-pressed={votes === p} onClick={() => setVotes(p)}>
              {p}
            </button>
          ))}
        </div>
        {(err.votes || !valid) && <p className="field-error">{err.votes ?? fill(t.errors.votes, { max })}</p>}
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
          className="field num text-lg tracking-wider"
          aria-invalid={err.phone ? true : undefined}
          required
        />
        {err.phone ? <p className="field-error">{err.phone}</p> : <p className="mt-1.5 text-xs leading-relaxed text-muted">{t.phoneHint}</p>}
      </div>

      <div>
        <label htmlFor="name" className="field-label">{t.name}</label>
        <input id="name" name="name" defaultValue={prev.name ?? ''} autoComplete="name" maxLength={120} className="field" />
      </div>

      <div className="border-y-2 border-dashed border-ink py-4">
        <div className="flex items-baseline gap-3 text-sm">
          <span className="text-ink-soft">{nf.format(valid ? votes : 0)} × {nf.format(price)} FCFA</span>
          <span className="leader" />
          <span className="display num text-3xl">{nf.format(valid ? votes * price : 0)} <span className="text-base">FCFA</span></span>
        </div>
        <p className="mt-1 text-xs text-muted">{t.feeNote}</p>
      </div>

      <button type="submit" disabled={pending || !valid} className="btn btn-ink w-full !py-4">
        {pending ? t.redirecting : fill(t.pay, { amount: nf.format(valid ? votes * price : 0) })}
      </button>
      <p className="text-center text-xs text-muted">{t.secure}</p>
    </form>
  );
}
