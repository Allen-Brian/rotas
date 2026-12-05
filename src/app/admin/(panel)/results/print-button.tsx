'use client';

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-ink !px-4 !py-2 text-sm">
      Print results
    </button>
  );
}
