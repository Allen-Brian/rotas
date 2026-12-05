/**
 * CSV response, Excel-friendly (UTF-8 BOM). Cells starting with = + - @
 * are prefixed with ' so a voter name like "=HYPERLINK(...)" cannot run as
 * a formula when the file is opened in Excel (CSV injection).
 */
export function csv(rows: Record<string, unknown>[], filename: string): Response {
  const cols = rows[0] ? Object.keys(rows[0]) : [];
  const cell = (v: unknown) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n');
  return new Response('﻿' + body, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="${filename}"`,
      'cache-control': 'no-store',
    },
  });
}
