export type IdentityRecord = {
  firstName: string;
  lastName: string;
  dateOfBirth: string; // YYYY-MM-DD
  phone: string; // E.164
};

export class ProviderUnavailable extends Error {}

export interface IdentityProvider {
  /** null means the number does not exist. Throws ProviderUnavailable when it cannot be checked. */
  lookupNin(nin: string): Promise<IdentityRecord | null>;
  lookupBvn(bvn: string): Promise<IdentityRecord | null>;
}

const SAMPLE: IdentityRecord = {
  firstName: 'Adaeze',
  lastName: 'Okafor',
  dateOfBirth: '1992-03-12',
  phone: '+2348000000000',
};

// Development only. Same test values as the app mock: ending 1 is not found, a NIN ending 9 is
// "service down", a BVN ending 2 belongs to a different name (goes to manual review).
export const mockProvider: IdentityProvider = {
  async lookupNin(nin) {
    if (nin.endsWith('9')) throw new ProviderUnavailable();
    return nin.endsWith('1') ? null : SAMPLE;
  },
  async lookupBvn(bvn) {
    if (bvn.endsWith('1')) return null;
    return bvn.endsWith('2') ? { ...SAMPLE, lastName: 'Different' } : SAMPLE;
  },
};

// The mock would verify anyone, so production refuses every lookup until a real provider is set.
const unconfigured: IdentityProvider = {
  async lookupNin() {
    throw new ProviderUnavailable();
  },
  async lookupBvn() {
    throw new ProviderUnavailable();
  },
};

export let identityProvider: IdentityProvider =
  process.env.NODE_ENV === 'production' ? unconfigured : mockProvider;

export function setIdentityProvider(next: IdentityProvider) {
  identityProvider = next;
}
