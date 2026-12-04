/** ₦1,240,000 */
export const naira = (n: number) => `₦${Math.round(Math.abs(n)).toLocaleString('en-NG')}`;

/** +₦230,000 / −₦250,000 */
export const signedNaira = (n: number) => `${n < 0 ? '−' : '+'}${naira(n)}`;

/** "2 hours ago", "Yesterday", "3 days ago" */
export function relativeTime(iso: string | null): string {
  if (!iso) return '';
  const diff = Date.now() - Date.parse(iso);
  const min = Math.round(diff / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'Yesterday';
  return `${d} days ago`;
}

/** 16 Nov 2026 */
export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
