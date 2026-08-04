/** Format an ISO date/timestamp for display as US-style MM/DD/YYYY, no time. */
export function formatDateUS(iso?: string | null): string {
  if (!iso) return '';
  let y: number, m: number, d: number;
  if (iso.includes('T')) {
    // Full timestamp — a real instant, so read it back in local time as usual.
    const dt = new Date(iso);
    if (isNaN(dt.getTime())) return iso;
    y = dt.getFullYear(); m = dt.getMonth() + 1; d = dt.getDate();
  } else {
    // Date-only ("YYYY-MM-DD") — parse the components directly. Passing this
    // through `new Date(iso)` reads it as UTC midnight, which can shift a day
    // backward once read back in a timezone behind UTC (same pitfall DateInput
    // avoids in components/DateInput.tsx).
    const parts = iso.slice(0, 10).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return iso;
    [y, m, d] = parts;
  }
  return `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}/${y}`;
}
