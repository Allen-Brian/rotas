/**
 * Cameroon mobile numbers.
 *
 * Accepts the ways people actually type them - "6 77 12 34 56",
 * "+237677123456", "00237 677-123-456" - and returns E.164 (+2376XXXXXXXX),
 * or null when it is not a Cameroonian mobile number. MTN and Orange
 * mobile numbers are 9 digits starting with 6.
 */
export function normalizeCameroonMobile(input: string): string | null {
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('237') && digits.length === 12) digits = digits.slice(3);
  if (!/^6\d{8}$/.test(digits)) return null;
  return `+237${digits}`;
}

/** "+237 6•• ••• 456" - enough for a voter to recognise their own number. */
export function maskPhone(e164: string): string {
  const local = e164.replace(/^\+237/, '');
  if (local.length !== 9) return '•••';
  return `+237 ${local[0]}•• ••• ${local.slice(6)}`;
}

/** "+237 677 12 34 56" for admin screens. */
export function formatPhone(e164: string): string {
  const l = e164.replace(/^\+237/, '');
  if (l.length !== 9) return e164;
  return `+237 ${l.slice(0, 3)} ${l.slice(3, 5)} ${l.slice(5, 7)} ${l.slice(7)}`;
}
