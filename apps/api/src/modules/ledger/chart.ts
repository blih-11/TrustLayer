export const ACCOUNT_TYPES = ['asset', 'liability', 'revenue', 'expense', 'equity'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type NormalSide = 'D' | 'C';

// Assets and expenses grow with debits. Liabilities, revenue and equity grow with credits.
export function defaultNormalSide(type: AccountType): NormalSide {
  return type === 'asset' || type === 'expense' ? 'D' : 'C';
}

export type SystemAccount = {
  code: string;
  type: AccountType;
  normalSide: NormalSide;
  name: string;
};

// The company's own accounts. Per-hospital and per-financing accounts (for example
// HOSPITAL_PAYABLE) are opened on demand with an owner.
export const SYSTEM_ACCOUNTS: readonly SystemAccount[] = [
  { code: 'CAPITAL', type: 'equity', normalSide: 'C', name: 'Capital funding the financing pool' },
  { code: 'CASH_POOL', type: 'asset', normalSide: 'D', name: 'Cash in the financing pool' },
  {
    code: 'CASH_IN_TRANSIT',
    type: 'asset',
    normalSide: 'D',
    name: 'Payments sent, not yet confirmed',
  },
  {
    code: 'LOAN_PRINCIPAL_RECV',
    type: 'asset',
    normalSide: 'D',
    name: 'Principal owed by patients',
  },
  {
    code: 'LOAN_FEE_RECV',
    type: 'asset',
    normalSide: 'D',
    name: 'Financing charges owed by patients',
  },
  {
    code: 'ECL_ALLOWANCE',
    type: 'asset',
    normalSide: 'C',
    name: 'Expected credit losses (contra asset)',
  },
  { code: 'HOSPITAL_PAYABLE', type: 'liability', normalSide: 'C', name: 'Owed to hospitals' },
  { code: 'UNEARNED_FEE', type: 'liability', normalSide: 'C', name: 'Fees not yet earned' },
  { code: 'FEE_INCOME', type: 'revenue', normalSide: 'C', name: 'Financing fee income' },
  { code: 'HOSPITAL_FEE_INCOME', type: 'revenue', normalSide: 'C', name: 'Hospital fee income' },
  {
    code: 'CREDIT_LOSS_EXPENSE',
    type: 'expense',
    normalSide: 'D',
    name: 'Credit losses and provisions',
  },
];
