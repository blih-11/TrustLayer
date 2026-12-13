'use client';
import { api, flow } from './api';
import { startSession } from './auth';

/** After the code: start the session, join Healthcare and pick up the hospital request. */
export async function healthSignedIn(code: string): Promise<string> {
  const f = flow.get();
  const r = await api.auth.verify({ phone: f.phone!, code });
  await startSession(r.setupToken);
  await api.me.enroll('health');
  const profile = await api.me.getProfile();
  if (!profile) return '/health/start/details';
  if (f.reference) await api.health.claimRequest(f.reference);
  return '/health';
}
