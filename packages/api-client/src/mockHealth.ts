/**
 * Healthcare part of the mock API. Lifecycle per PRD 12.1: hospital request (or patient start)
 * → consent → identity → bank → assessment → offer → agreement → deposit → settlement → repayments.
 * Test values: a bill over ₦1,500,000 goes to human review; bank "Sample Bank C" fails;
 * a card payment of exactly ₦1 fails. Payments confirm about 3 seconds after they start.
 */
import type {
  Application,
  HealthNotice,
  Hospital,
  Instalment,
  Offer,
  PayMethod,
  Payment,
  SupportRequest,
} from '@trustlayer/types';

export type HealthState = {
  applications: Application[];
  payments: Payment[];
  methods: PayMethod[];
  support: SupportRequest[];
  notices: HealthNotice[];
};

let seq = 5000;
const id = (p: string) => `${p}_${++seq}`;
const now = () => new Date().toISOString();
const D = 86_400_000;
const at = (ms: number) => new Date(Date.now() + ms).toISOString();

export const hospitals: Hospital[] = [
  {
    id: 'hsp_crystal',
    name: 'Crystalline Medicare',
    category: 'General hospital',
    city: 'Lagos',
    area: 'Lekki',
    address: '12 Admiralty Way, Lekki Phase 1',
    distanceKm: 2.4,
    services: ['Surgery', 'Maternity', 'Diagnostics', 'Dental'],
    branches: [
      { id: 'br_lekki', name: 'Lekki', address: '12 Admiralty Way' },
      { id: 'br_ikeja', name: 'Ikeja', address: '4 Allen Avenue' },
    ],
    hours: 'Open 24 hours',
  },
  {
    id: 'hsp_island',
    name: 'Lagos Island Clinic',
    category: 'Clinic',
    city: 'Lagos',
    area: 'Lagos Island',
    address: '8 Broad Street',
    distanceKm: 6.1,
    services: ['General practice', 'Diagnostics'],
    branches: [{ id: 'br_island', name: 'Broad Street', address: '8 Broad Street' }],
    hours: 'Mon–Sat, 8am–8pm',
  },
  {
    id: 'hsp_ikoyi',
    name: 'Ikoyi Specialist Centre',
    category: 'Specialist hospital',
    city: 'Lagos',
    area: 'Ikoyi',
    address: '14 Kingsway Road, Ikoyi',
    distanceKm: 1.8,
    services: ['Surgery', 'Cardiology', 'Diagnostics'],
    branches: [{ id: 'br_kingsway', name: 'Kingsway', address: '14 Kingsway Road' }],
    hours: 'Open 24 hours',
  },
  {
    id: 'hsp_glover',
    name: 'Glover Maternity Home',
    category: 'Specialist hospital',
    city: 'Lagos',
    area: 'Ikoyi',
    address: '3 Glover Road, Ikoyi',
    distanceKm: 2.1,
    services: ['Maternity', 'Paediatrics'],
    branches: [{ id: 'br_glover', name: 'Glover Road', address: '3 Glover Road' }],
    hours: 'Open 24 hours',
  },
  {
    id: 'hsp_vi',
    name: 'Victoria Island Diagnostics',
    category: 'Clinic',
    city: 'Lagos',
    area: 'Victoria Island',
    address: '27 Adeola Odeku Street',
    distanceKm: 3.6,
    services: ['Diagnostics', 'Scans', 'Lab tests'],
    branches: [{ id: 'br_adeola', name: 'Adeola Odeku', address: '27 Adeola Odeku Street' }],
    hours: 'Mon–Sat, 7am–9pm',
  },
  {
    id: 'hsp_obalende',
    name: 'Obalende Family Clinic',
    category: 'Clinic',
    city: 'Lagos',
    area: 'Obalende',
    address: '9 Awolowo Road, Obalende',
    distanceKm: 4.4,
    services: ['General practice', 'Dental'],
    branches: [{ id: 'br_awolowo', name: 'Awolowo Road', address: '9 Awolowo Road' }],
    hours: 'Mon–Sat, 8am–8pm',
  },
  {
    id: 'hsp_cedar',
    name: 'Cedarcrest Specialist Hospital',
    category: 'Specialist hospital',
    city: 'Abuja',
    area: 'Gudu',
    address: '1 Sam Mbakwe Street',
    distanceKm: null,
    services: ['Orthopaedics', 'Cardiology', 'Surgery'],
    branches: [{ id: 'br_gudu', name: 'Gudu', address: '1 Sam Mbakwe Street' }],
    hours: 'Open 24 hours',
  },
  {
    id: 'hsp_mercy',
    name: 'Mercy Eye Centre',
    category: 'Eye hospital',
    city: 'Ibadan',
    area: 'Bodija',
    address: '22 Awolowo Avenue',
    distanceKm: null,
    services: ['Ophthalmology'],
    branches: [{ id: 'br_bodija', name: 'Bodija', address: '22 Awolowo Avenue' }],
    hours: 'Mon–Fri, 8am–5pm',
  },
  {
    id: 'hsp_harbour',
    name: 'Harbour Dental',
    category: 'Dental clinic',
    city: 'Port Harcourt',
    area: 'GRA',
    address: '5 Tombia Street',
    distanceKm: null,
    services: ['Dental'],
    branches: [{ id: 'br_gra', name: 'GRA', address: '5 Tombia Street' }],
    hours: 'Mon–Sat, 9am–6pm',
  },
];

function schedule(
  financed: number,
  months: number,
  startOffsetDays: number,
  paidCount = 0,
): Instalment[] {
  const fee = Math.round(financed * 0.05);
  const monthly = Math.round((financed + fee) / months);
  return Array.from({ length: months }, (_, i) => {
    const due = at((startOffsetDays + i * 30) * D);
    const paid = i < paidCount;
    return {
      n: i + 1,
      dueDate: due,
      amount: i === months - 1 ? financed + fee - monthly * (months - 1) : monthly,
      status: paid ? 'paid' : i === paidCount ? 'due' : 'upcoming',
      paidAt: paid ? at((startOffsetDays + i * 30 - 2) * D) : null,
    } as Instalment;
  });
}

export function makeOffer(totalBill: number): Offer {
  const contribution = Math.round(totalBill * 0.2);
  const financed = totalBill - contribution;
  const fee = Math.round(financed * 0.05);
  const months = 5;
  const sch = schedule(financed, months, 30);
  return {
    totalBill,
    contribution,
    financed,
    fee,
    totalRepay: financed + fee,
    months,
    monthly: sch[0]!.amount,
    frequency: 'monthly',
    firstDue: sch[0]!.dueDate,
    expiresAt: at(7 * D),
    schedule: sch,
    lateFee:
      'A late fee of ₦2,000 applies after 7 days. We remind you before every due date and can arrange more time if you ask.',
    agreementVersion: '1.0',
  };
}

export function newApplication(
  hospitalId: string,
  totalBill: number,
  startedBy: 'hospital' | 'patient',
  branch: string | null,
): Application {
  const h = hospitals.find((x) => x.id === hospitalId)!;
  return {
    id: id('app'),
    reference: `HF-0000-${String(seq).slice(-4)}`,
    hospital: { id: h.id, name: h.name, branch },
    treatmentCategory: 'Surgery',
    totalBill,
    contribution: Math.round(totalBill * 0.2),
    financed: totalBill - Math.round(totalBill * 0.2),
    status: 'awaiting_patient_consent',
    statusNote: null,
    createdAt: now(),
    updatedAt: now(),
    startedBy,
    consentGiven: false,
    bankConnected: false,
    profileLinked: false,
    offer: null,
    agreementAcceptedAt: null,
    deposit: null,
    settledAt: null,
    plan: null,
  };
}

export function newHealthState(): HealthState {
  return { applications: [], payments: [], methods: [], support: [], notices: [] };
}

export function demoHealthState(): HealthState {
  const s = newHealthState();
  const waiting = newApplication('hsp_crystal', 500_000, 'hospital', 'Lekki');
  waiting.reference = 'HF-0000-0001';
  const active = newApplication('hsp_island', 420_000, 'patient', 'Broad Street');
  const offer = makeOffer(420_000);
  Object.assign(active, {
    reference: 'HF-0000-0002',
    status: 'settled',
    consentGiven: true,
    bankConnected: true,
    profileLinked: true,
    offer,
    agreementAcceptedAt: at(-70 * D),
    settledAt: at(-69 * D),
    createdAt: at(-72 * D),
    plan: (() => {
      const ins = schedule(offer.financed, 5, -40, 2);
      const paid = ins.filter((i) => i.status === 'paid').reduce((t, i) => t + i.amount, 0);
      return {
        outstanding: offer.totalRepay - paid,
        paid,
        total: offer.totalRepay,
        instalments: ins,
        earlyRepaymentAllowed: true,
      };
    })(),
  });
  s.applications = [waiting, active];
  s.methods = [
    {
      id: id('pm'),
      kind: 'bank',
      label: 'Sample Bank A',
      detail: 'Savings ••••4821',
      isDefault: true,
      balance: null,
    },
    {
      id: id('pm'),
      kind: 'card',
      label: 'Visa',
      detail: '•••• 4417 · expires 08/28',
      isDefault: false,
      balance: null,
    },
  ];
  s.payments = [
    {
      id: id('pay'),
      reference: 'PAY-0101',
      applicationId: active.id,
      kind: 'deposit',
      amount: offer.contribution,
      method: 'card',
      status: 'confirmed',
      createdAt: at(-70 * D),
      confirmedAt: at(-70 * D),
    },
    ...active
      .plan!.instalments.filter((i) => i.status === 'paid')
      .map((i) => ({
        id: id('pay'),
        reference: `PAY-01${i.n + 1}0`,
        applicationId: active.id,
        kind: 'instalment' as const,
        amount: i.amount,
        method: 'bank' as const,
        status: 'confirmed' as const,
        createdAt: i.paidAt!,
        confirmedAt: i.paidAt,
      })),
  ];
  s.notices = [
    {
      id: id('n'),
      title: 'New financing request',
      body: 'Crystalline Medicare started a request for you.',
      createdAt: at(-0.1 * D),
      unread: true,
      applicationId: waiting.id,
    },
    {
      id: id('n'),
      title: 'Payment received',
      body: 'Instalment 2 for HF-0000-0002 is confirmed.',
      createdAt: at(-10 * D),
      unread: false,
      applicationId: active.id,
    },
  ];
  return s;
}

export const AWAITING_APPROVAL =
  'Your linked Credit profile has been analysed. A TrustLayer officer is approving the request.';

/** Moves time-based steps forward each time state is read. */
export function advance(s: HealthState) {
  for (const a of s.applications) {
    const age = Date.now() - Date.parse(a.updatedAt);
    // Analysing → waiting for approval by a TrustLayer officer → approved (small bills, in the demo).
    if (a.status === 'awaiting_assessment' && age > 4000) {
      Object.assign(a, {
        status: 'under_review',
        statusNote:
          a.totalBill > 1_500_000
            ? 'A person is checking this request because the amount is large.'
            : AWAITING_APPROVAL,
        updatedAt: now(),
      });
    } else if (a.status === 'under_review' && a.statusNote === AWAITING_APPROVAL && age > 6000) {
      Object.assign(a, {
        status: 'approved',
        statusNote: null,
        offer: makeOffer(a.totalBill),
        updatedAt: now(),
      });
      s.notices.unshift({
        id: id('n'),
        title: 'Your offer is ready',
        body: `Review the terms for ${a.reference}.`,
        createdAt: now(),
        unread: true,
        applicationId: a.id,
      });
    }
    if (
      (a.status === 'ready_for_settlement' || a.status === 'settlement_processing') &&
      age > 5000
    ) {
      const ins = a.offer!.schedule;
      Object.assign(a, {
        status: 'settled',
        settledAt: now(),
        updatedAt: now(),
        plan: {
          outstanding: a.offer!.totalRepay,
          paid: 0,
          total: a.offer!.totalRepay,
          instalments: ins,
          earlyRepaymentAllowed: true,
        },
      });
      s.notices.unshift({
        id: id('n'),
        title: 'Your hospital has been paid',
        body: `${a.hospital.name} received the approved amount for ${a.reference}.`,
        createdAt: now(),
        unread: true,
        applicationId: a.id,
      });
    }
  }
  for (const p of s.payments) {
    if (
      (p.status === 'processing' || p.status === 'pending') &&
      Date.now() - Date.parse(p.createdAt) > 3000
    ) {
      p.status = p.amount === 1 ? 'failed' : 'confirmed';
      p.confirmedAt = p.status === 'confirmed' ? now() : null;
      const a = s.applications.find((x) => x.id === p.applicationId);
      if (!a || p.status !== 'confirmed') continue;
      if (p.kind === 'deposit') {
        Object.assign(a, { deposit: p, status: 'settlement_processing', updatedAt: now() });
      } else if (a.plan) {
        let left = p.amount;
        for (const i of a.plan.instalments) {
          if (left <= 0) break;
          if (i.status === 'paid') continue;
          if (left >= i.amount) {
            i.status = 'paid';
            i.paidAt = now();
            left -= i.amount;
          } else break;
        }
        const next = a.plan.instalments.find((i) => i.status !== 'paid');
        if (next && next.status === 'upcoming') next.status = 'due';
        a.plan.paid += p.amount;
        a.plan.outstanding = Math.max(0, a.plan.total - a.plan.paid);
        s.notices.unshift({
          id: id('n'),
          title: 'Payment received',
          body: `${a.reference}: payment of ₦${p.amount.toLocaleString('en-NG')} is confirmed.`,
          createdAt: now(),
          unread: true,
          applicationId: a.id,
        });
      }
    }
  }
}

export function startPatientApplication(
  s: HealthState,
  hospitalId: string,
  billReference: string,
  branch: string | null,
): Application | null {
  if (!hospitals.some((h) => h.id === hospitalId)) return null;
  const amount = /big/i.test(billReference) ? 1_800_000 : 500_000;
  const a = newApplication(hospitalId, amount, 'patient', branch);
  s.applications.unshift(a);
  return a;
}

export function startPayment(
  s: HealthState,
  a: Application,
  kind: Payment['kind'],
  amount: number,
  method: Payment['method'],
): Payment {
  const p: Payment = {
    id: id('pay'),
    reference: `PAY-${String(seq).slice(-4)}`,
    applicationId: a.id,
    kind,
    amount,
    method,
    status: method === 'transfer' ? 'pending' : 'processing',
    createdAt: now(),
    confirmedAt: null,
  };
  s.payments.unshift(p);
  return p;
}

export function newSupport(
  subject: string,
  text: string,
  kind: SupportRequest['kind'],
): SupportRequest {
  return {
    id: id('sr'),
    reference: `SR-${String(seq).slice(-4)}`,
    subject,
    kind,
    status: 'open',
    messages: [{ from: 'you', text, at: now() }],
    createdAt: now(),
  };
}
