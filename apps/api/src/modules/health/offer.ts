import { config } from '../../config.js';

const DAY = 86_400_000;

/** The patient pays 30% (rounded up to a whole naira); the lending partner finances the rest. */
export function split(totalBill: number) {
  const contribution = Math.ceil((totalBill * config.contributionPercent) / 100);
  return { contribution, financed: totalBill - contribution };
}

/** Amounts are whole naira. The fee is whatever the lender sets; TrustLayer adds none. */
export function makeOffer(totalBill: number, fee: number, months: number, from = new Date()) {
  const { contribution, financed } = split(totalBill);
  const totalRepay = financed + fee;
  const monthly = Math.floor(totalRepay / months);
  const schedule = Array.from({ length: months }, (_, i) => ({
    n: i + 1,
    dueDate: new Date(from.getTime() + (i + 1) * 30 * DAY).toISOString(),
    // The last instalment takes the remainder, so the parts add up exactly.
    amount: i === months - 1 ? totalRepay - monthly * (months - 1) : monthly,
    status: 'upcoming' as const,
    paidAt: null,
  }));
  return {
    totalBill,
    contribution,
    financed,
    fee,
    totalRepay,
    months,
    monthly,
    frequency: 'monthly' as const,
    firstDue: schedule[0]!.dueDate,
    expiresAt: new Date(from.getTime() + config.offerValidDays * DAY).toISOString(),
    schedule,
    // Placeholder until the lender's terms are agreed.
    lateFee: 'Late payment terms are set by the lender. Ask before you accept.',
    agreementVersion: '0.1-draft',
  };
}
