import { z } from 'zod';

/**
 * The two product spaces inside one app. Each store build opens one of them first;
 * the other is reachable from the switch card on each home screen.
 */
export const spaceSchema = z.enum(['credit', 'health']);
export type Space = z.infer<typeof spaceSchema>;

export const spaceLabels: Record<Space, string> = {
  credit: 'TrustLayer Credit',
  health: 'TrustLayer Healthcare',
};
