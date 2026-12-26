// Format checks for the KYC form. They catch typing mistakes; they don't prove whose number it is.

/** 'none' until the form is sent, then an admin decides in the dashboard. */
export type KycStatus = 'none' | 'pending' | 'approved' | 'rejected';

/** A 10-digit Indian mobile number, typed with or without +91, 0 or spaces. Null when it isn't one. */
export function cleanPhone(input: string) {
  return /^(?:\+?91|0)?([6-9]\d{9})$/.exec(input.replace(/[\s-]/g, ''))?.[1] ?? null;
}

/** Adds the slashes while a date is typed as DD/MM/YYYY. */
export function formatDob(input: string) {
  const d = input.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
}

/** DD/MM/YYYY as YYYY-MM-DD, or null when it isn't a real date in the past. */
export function cleanDob(input: string) {
  const [, day, month, year] = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input) ?? [];
  if (!year || year < '1900') return null;
  const iso = `${year}-${month}-${day}`;
  const date = new Date(`${iso}T00:00:00Z`);
  // 31/02 is either refused or rolled over to March.
  return !isNaN(+date) && date.toISOString().startsWith(iso) && +date < Date.now() ? iso : null;
}

/** The PAN in capitals, or null when it can't be one. The 4th letter of a person's PAN is always P. */
export function cleanPan(input: string) {
  const pan = input.replace(/[\s-]/g, '').toUpperCase();
  return /^[A-Z]{3}P[A-Z]\d{4}[A-Z]$/.test(pan) ? pan : null;
}
