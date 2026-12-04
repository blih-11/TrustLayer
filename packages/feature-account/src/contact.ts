import type { Contact } from '@trustlayer/types';

/** Turns what a Nigerian user types (0801 234 5678, 801..., +234...) into E.164. */
export function toE164(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  if (input.trim().startsWith('+')) return /^\d{8,15}$/.test(digits) ? `+${digits}` : null;
  const local = digits.startsWith('234') ? digits.slice(3) : digits.replace(/^0/, '');
  return /^[789]\d{9}$/.test(local) ? `+234${local}` : null;
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** "+234 801 *** 5678" or "a****@company.com" for confirmation screens. */
export function maskContact(c: Contact | null): string {
  if (!c) return '';
  if (c.phone) {
    const d = c.phone.replace(/^\+234/, '');
    return `+234 ${d.slice(0, 3)} *** ${d.slice(-4)}`;
  }
  const [user = '', domain = ''] = (c.email ?? '').split('@');
  return `${user.slice(0, 1)}****@${domain}`;
}

export const contactLabel = (c: Contact | null) => (c?.phone ? 'phone' : 'email');
