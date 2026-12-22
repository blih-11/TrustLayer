export type LedgerErrorCode =
  | 'INVALID_INPUT'
  | 'UNBALANCED'
  | 'ACCOUNT_NOT_FOUND'
  | 'ACCOUNT_CLOSED'
  | 'MIXED_CURRENCY'
  | 'IDEMPOTENCY_CONFLICT'
  | 'NOT_FOUND'
  | 'ALREADY_REVERSED'
  | 'CANNOT_REVERSE_REVERSAL';

export class LedgerError extends Error {
  constructor(
    readonly code: LedgerErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'LedgerError';
  }
}
