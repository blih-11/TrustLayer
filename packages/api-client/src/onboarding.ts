import { z } from 'zod';
import {
  onboardingApplicationSchema,
  type Invite,
  type OnboardingApplication,
  type OnboardingDocument,
  type OrgDetails,
  type OrgKind,
  type Representative,
} from '@trustlayer/types';
import { createHttp, type ClientOptions } from './http';
import type { MockStorage } from './mock';

/** Typed client for organisation onboarding (PROPOSED /onboarding/* contracts). */
export function createOnboardingClient(opts: ClientOptions) {
  const { request } = createHttp(opts);
  const A = onboardingApplicationSchema;
  const base = '/onboarding/applications';
  return {
    start: (kind: OrgKind) => request('POST', base, A, { kind }),
    get: (id: string) => request('GET', `${base}/${id}`, A),
    update: (
      id: string,
      body: Partial<{
        details: OrgDetails;
        representative: Representative;
        plan: 'starter' | 'professional' | 'enterprise';
        invites: Invite[];
      }>,
    ) => request('PATCH', `${base}/${id}`, A, body),
    upload: (id: string, key: string, fileName: string) =>
      request('POST', `${base}/${id}/documents`, A, { key, fileName }),
    submit: (id: string) => request('POST', `${base}/${id}/submit`, A, {}),
    acceptAgreement: (id: string) => request('POST', `${base}/${id}/agreement`, A, {}),
    sendInvites: (id: string, invites: Invite[]) =>
      request('POST', `${base}/${id}/invites`, A, { invites }),
    /** Demo only (mock mode): stands in for TrustLayer compliance deciding in the admin console. */
    demoDecision: (id: string, decision: 'approve' | 'more_information' | 'reject') =>
      request('POST', `${base}/${id}/demo-decision`, A, { decision }),
  };
}
export type OnboardingClient = ReturnType<typeof createOnboardingClient>;

const now = () => new Date().toISOString();
const DOCS: Record<OrgKind, Array<[string, string, boolean]>> = {
  hospital: [
    ['cac', 'CAC registration', true],
    ['licence', 'Facility registration or operating licence', true],
    ['rep_id', 'Authorised representative ID', true],
    ['settlement', 'Settlement account details', true],
    ['ownership', 'Proof of account ownership', true],
    ['other', 'Other facility documents', false],
  ],
  institution: [
    ['cac', 'CAC registration certificate', true],
    ['licence', 'Operating licence or regulatory approval', true],
    ['address', 'Proof of business address', true],
    ['dpa', 'Data protection compliance details', false],
  ],
};
const CHECKS: Record<OrgKind, Array<[string, string, string]>> = {
  hospital: [
    ['submitted', 'Submitted', 'Your registration and documents reached us.'],
    ['documents', 'Documents check', 'We check each document against your registration.'],
    ['account', 'Account check', 'We confirm the settlement account belongs to your hospital.'],
    ['decision', 'Decision', 'You will see approval or the reason if we cannot approve.'],
  ],
  institution: [
    ['submitted', 'Submitted', 'Your business, representative, plan and team details reached us.'],
    ['business', 'Business check', 'We verify your registration and licence.'],
    ['representative', 'Representative check', 'We verify the person acting for your institution.'],
    ['decision', 'Decision', 'You will see approval, or what to fix if we cannot approve.'],
  ],
};

function fresh(kind: OrgKind, n: number): OnboardingApplication {
  return {
    id: `onb_${Date.now().toString(36)}${n}`,
    reference: `${kind === 'hospital' ? 'HR' : 'LI'}-${String(400 + n).padStart(4, '0')}`,
    kind,
    status: 'draft',
    details: null,
    representative: null,
    documents: DOCS[kind].map(([key, label, required]): OnboardingDocument => ({
      key,
      label,
      required,
      fileName: null,
      uploadedAt: null,
      issue: null,
    })),
    plan: null,
    invites: [],
    submittedAt: null,
    reviewedAt: null,
    checks: CHECKS[kind].map(([key, title, body]) => ({ key, title, body, state: 'waiting' })),
    requestedDocument: null,
    agreementAcceptedAt: null,
    activatedAt: null,
    invitesSentAt: null,
  };
}

const setChecks = (
  a: OnboardingApplication,
  states: Array<'done' | 'active' | 'waiting' | 'failed'>,
) => a.checks.forEach((c, i) => (c.state = states[i] ?? 'waiting'));

/** In-browser stand-in for the onboarding API. Review moves forward a little each time it is read. */
export function createOnboardingMockFetch(
  opts: { latencyMs?: number; storage?: MockStorage } = {},
): typeof fetch {
  const latency = opts.latencyMs ?? 300;
  let apps: Record<string, OnboardingApplication> = {};
  try {
    apps = JSON.parse(opts.storage?.load() ?? '') ?? {};
  } catch {
    apps = {};
  }
  const save = () => opts.storage?.save(JSON.stringify(apps));

  /** Under review: documents check finishes after a few seconds, then the next check starts. */
  const advance = (a: OnboardingApplication) => {
    if (a.status !== 'under_review' || !a.submittedAt) return;
    const age = Date.now() - Date.parse(a.submittedAt);
    if (age > 5000 && a.checks[1]!.state === 'active') setChecks(a, ['done', 'done', 'active']);
  };

  return async (input, init) => {
    await new Promise((r) => setTimeout(r, latency));
    const url = new URL(typeof input === 'string' ? input : (input as Request).url);
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body ? JSON.parse(String(init.body)) : {};
    const send = (status: number, json: unknown) =>
      new Response(JSON.stringify(json), {
        status,
        headers: { 'Content-Type': 'application/json' },
      });
    const ok = (a: OnboardingApplication) => {
      save();
      return send(200, a);
    };
    const m = url.pathname.match(/^\/onboarding\/applications(?:\/([^/]+))?(?:\/([^/]+))?$/);
    if (!m) return send(404, { error: 'Not found' });
    const [, id, action] = m;

    if (!id && method === 'POST') {
      const kind = body.kind === 'institution' ? 'institution' : 'hospital';
      const a = fresh(kind, Object.keys(apps).length + 12);
      apps[a.id] = a;
      save();
      return send(201, a);
    }
    const a = id ? apps[id] : undefined;
    if (!a) return send(404, { error: 'We could not find that application. Start again.' });
    advance(a);

    if (!action && method === 'GET') return ok(a);
    if (!action && method === 'PATCH') {
      if (body.details) a.details = body.details;
      if (body.representative) a.representative = body.representative;
      if (body.plan) a.plan = body.plan;
      if (body.invites) a.invites = body.invites;
      return ok(a);
    }
    if (action === 'documents' && method === 'POST') {
      const d = a.documents.find((x) => x.key === body.key);
      if (!d) return send(404, { error: 'Unknown document' });
      Object.assign(d, { fileName: String(body.fileName), uploadedAt: now(), issue: null });
      if (a.status === 'more_information' && a.requestedDocument?.key === d.key) {
        a.status = 'under_review';
        a.requestedDocument = null;
        a.submittedAt = now();
        setChecks(a, ['done', 'active']);
      }
      return ok(a);
    }
    if (action === 'submit' && method === 'POST') {
      if (!a.details) return send(400, { error: 'Add your details first.' });
      const missing = a.documents.filter((d) => d.required && !d.fileName);
      if (missing.length)
        return send(400, {
          error: `Upload ${missing.map((d) => d.label.toLowerCase()).join(', ')}.`,
        });
      if (a.kind === 'institution' && !a.representative?.confirmedAuthority)
        return send(400, { error: 'Add and confirm the authorised representative.' });
      if (a.kind === 'institution' && !a.plan) return send(400, { error: 'Choose a plan.' });
      Object.assign(a, { status: 'under_review', submittedAt: now(), requestedDocument: null });
      a.documents.forEach((d) => (d.issue = null));
      setChecks(a, ['done', 'active']);
      return ok(a);
    }
    if (action === 'demo-decision' && method === 'POST') {
      a.reviewedAt = now();
      if (body.decision === 'approve') {
        setChecks(a, ['done', 'done', 'done', 'done']);
        a.status = a.kind === 'hospital' ? 'awaiting_agreement' : 'active';
        if (a.status === 'active') a.activatedAt = now();
      } else if (body.decision === 'more_information') {
        const key = a.kind === 'hospital' ? 'ownership' : 'address';
        a.status = 'more_information';
        a.requestedDocument = {
          key,
          title: 'We need one more document',
          body:
            a.kind === 'hospital'
              ? 'Please upload proof of account ownership. The file we received was unclear, so we could not read the account name.'
              : 'Please upload a recent proof of business address. The file we received was more than three months old.',
        };
        setChecks(a, ['done', 'active']);
      } else {
        a.status = 'changes_requested';
        setChecks(a, ['done', 'failed']);
        const issues: Record<string, string> =
          a.kind === 'hospital'
            ? {
                ownership:
                  'Settlement account name does not match. The account name on your proof of ownership does not match the registered hospital name. Upload a statement or bank letter in the hospital name.',
                licence:
                  'Facility operating licence has expired. The licence we received is past its expiry date. Upload the current licence.',
              }
            : {
                licence:
                  'Operating licence could not be confirmed with the regulator. Upload the latest approval letter.',
              };
        a.documents.forEach((d) => (d.issue = issues[d.key] ?? null));
      }
      return ok(a);
    }
    if (action === 'agreement' && method === 'POST') {
      if (a.status !== 'awaiting_agreement')
        return send(409, { error: 'The agreement opens once your documents are verified.' });
      Object.assign(a, { status: 'active', agreementAcceptedAt: now(), activatedAt: now() });
      return ok(a);
    }
    if (action === 'invites' && method === 'POST') {
      if (a.status !== 'active')
        return send(409, { error: 'Invitations are sent after activation.' });
      a.invites = z.array(z.object({ email: z.string(), role: z.string() })).parse(body.invites);
      a.invitesSentAt = now();
      return ok(a);
    }
    return send(405, { error: 'Not allowed' });
  };
}
