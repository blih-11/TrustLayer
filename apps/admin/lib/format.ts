/** ₦1,240,000 */
export const naira = (n: number) => `₦${Math.round(n).toLocaleString('en-NG')}`;
/** ₦86.4M / ₦920K */
export const nairaShort = (n: number) =>
  n >= 1_000_000
    ? `₦${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
    : n >= 1000
      ? `₦${Math.round(n / 1000)}K`
      : naira(n);
/** Today / Yesterday / 12 Nov */
export function dayLabel(iso: string) {
  const d = new Date(iso);
  const days = Math.floor(
    (new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000,
  );
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
export function ago(iso: string) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return dayLabel(iso);
}
