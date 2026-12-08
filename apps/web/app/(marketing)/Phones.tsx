import type { ReactNode } from 'react';
import {
  BarChart3,
  Check,
  Database,
  House,
  Landmark,
  User,
  CreditCard,
  FilePlus,
} from 'lucide-react';

/** Phone frame drawn in code, matching the Figma "Phone mockup" (navy bezel, white screen, notch). */
export function Phone({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-[46px] border border-[#2b3d5c] bg-[#060c1a] p-[10px] shadow-[0_40px_80px_-20px_rgba(0,0,0,0.6)] ${className}`}
      aria-hidden
    >
      <div className="relative h-full overflow-hidden rounded-[38px] bg-white text-[#0a1327]">
        <div className="flex items-center justify-between px-6 pt-3 text-[11px] font-semibold">
          <span>9:41</span>
          <span className="absolute top-2 left-1/2 h-6 w-24 -translate-x-1/2 rounded-full bg-[#060c1a]" />
          <span className="flex gap-1">
            <span className="h-2 w-3 rounded-sm bg-[#0a1327]" />
            <span className="h-2 w-4 rounded-sm border border-[#0a1327]" />
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

function Row({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <div
      className={`flex justify-between py-1 text-[11px] ${bold ? 'font-semibold' : 'text-[#475467]'}`}
    >
      <span>{k}</span>
      <span className="font-mono">{v}</span>
    </div>
  );
}

/** Screen O1 · Offer ready */
export function OfferScreen() {
  return (
    <div className="flex h-full flex-col px-5 pt-5 pb-4">
      <span className="flex size-11 items-center justify-center rounded-[14px] bg-[#14733f] text-white">
        <Check size={24} strokeWidth={2.5} />
      </span>
      <p className="mt-4 text-[19px] leading-tight font-bold">You have a financing offer</p>
      <p className="mt-2 text-[11px] text-[#475467]">
        Based on what you can comfortably afford for this request.
      </p>
      <div className="mt-4 rounded-xl border border-[#d0d7de] p-3">
        <Row k="Treatment total" v="₦500,000.00" />
        <Row k="Initial contribution" v="₦100,000.00" />
        <Row k="Financed by Trustlayer" v="₦400,000.00" bold />
      </div>
      <div className="mt-3 rounded-xl bg-[#f2f4f7] p-3 text-[10px] text-[#475467]">
        <span className="mb-1 inline-flex items-center gap-1 rounded border border-[#2563eb]/40 bg-[#eff6ff] px-1.5 py-0.5 font-medium text-[#1d4ed8]">
          <span className="size-1.5 rounded-full border border-current" /> AI inference
        </span>
        <p>
          Automated assessment. Review the full terms before you decide. Nothing is final until you
          accept.
        </p>
      </div>
      <div className="mt-auto flex flex-col gap-2">
        <span className="rounded-xl bg-[#0f766e] py-2.5 text-center text-[12px] font-semibold text-white">
          Review offer
        </span>
        <span className="text-center text-[11px] font-medium text-[#475467]">Save for later</span>
      </div>
    </div>
  );
}

function TabBar({ tabs }: { tabs: Array<[string, typeof House]> }) {
  return (
    <div className="absolute inset-x-4 bottom-4 flex justify-around rounded-[22px] border border-white/80 bg-white/80 py-1.5 shadow-[0_8px_24px_rgba(10,19,39,0.12)] backdrop-blur">
      {tabs.map(([l, Icon], i) => (
        <span
          key={l}
          className={`flex flex-col items-center gap-0.5 px-2 text-[9px] ${i === 0 ? 'font-semibold text-[#0f766e]' : 'text-[#667085]'}`}
        >
          <Icon size={15} />
          {l}
        </span>
      ))}
    </div>
  );
}

function Greeting() {
  return (
    <div className="flex items-center gap-2">
      <span className="flex size-8 items-center justify-center rounded-full bg-[#e6f6f3] text-[10px] font-semibold text-[#0f766e]">
        AO
      </span>
      <div>
        <p className="text-[13px] font-bold">Hello, Adaeze</p>
        <p className="text-[10px] text-[#667085]">Welcome back</p>
      </div>
    </div>
  );
}

/** Screen C · Credit home */
export function CreditHomeScreen() {
  return (
    <div className="flex h-full flex-col gap-3 px-4 pt-4">
      <Greeting />
      <div className="rounded-xl border border-[#d0d7de] p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold">Financial identity</p>
          <span className="rounded border border-[#14733f]/40 bg-[#ecfdf3] px-1.5 text-[9px] text-[#14733f]">
            ● Verified
          </span>
        </div>
        <div className="mt-2 h-1.5 rounded-full bg-[#eaecf0]">
          <div className="h-full w-3/5 rounded-full bg-[#0f766e]" />
        </div>
        <p className="mt-1.5 text-[9px] text-[#667085]">
          Profile completeness 60% · 1 of 3 accounts connected
        </p>
      </div>
      <div className="rounded-xl border border-[#d0d7de] p-3">
        <p className="text-[9px] font-semibold tracking-wider text-[#667085]">LAST ASSESSMENT</p>
        <p className="text-[12px] font-semibold">16 Nov 2026</p>
        <p className="text-[10px] font-semibold text-[#0f766e]">View result and history ›</p>
      </div>
      <div className="rounded-xl border border-[#2fc9b7]/50 bg-[#effaf8] p-3">
        <p className="text-[11px] font-semibold">Healthcare financing</p>
        <p className="text-[9px] text-[#667085]">A separate Trustlayer app</p>
        <p className="mt-1 text-[10px] text-[#475467]">
          Need treatment? Apply to spread the cost at a participating hospital.
        </p>
        <span className="mt-2 block rounded-lg border border-[#d0d7de] bg-white py-1.5 text-center text-[10px] font-semibold">
          Open Healthcare
        </span>
      </div>
      <TabBar
        tabs={[
          ['Home', House],
          ['Analysis', BarChart3],
          ['Data', Database],
          ['Profile', User],
        ]}
      />
    </div>
  );
}

/** Screen H · Healthcare home with a request from the hospital */
export function HealthHomeScreen() {
  return (
    <div className="flex h-full flex-col gap-3 px-4 pt-4">
      <Greeting />
      <div className="rounded-2xl bg-[linear-gradient(135deg,#0f766e,#0a1327)] p-3.5 text-white">
        <p className="text-[8px] font-semibold tracking-wider text-white/70">
          FINANCING REQUEST FROM YOUR HOSPITAL
        </p>
        <div className="mt-1 flex items-center justify-between">
          <p className="text-[13px] font-semibold">Crystalline Medicare</p>
          <span className="rounded-full bg-white/15 px-2 text-[9px]">Pending</span>
        </div>
        <p className="font-mono text-[9px] text-white/70">HF-0000-0001</p>
        <div className="mt-2 flex justify-between text-[10px]">
          <span className="text-white/70">Treatment total</span>
          <span className="font-mono">₦500,000.00</span>
        </div>
        <span className="mt-2.5 block rounded-lg bg-white py-1.5 text-center text-[10px] font-semibold text-[#0f766e]">
          Apply for financing
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          ['Find a hospital', Landmark],
          ['My applications', FilePlus],
        ].map(([l, Icon]) => {
          const I = Icon as typeof House;
          return (
            <span
              key={l as string}
              className="flex flex-col gap-1 rounded-xl border border-[#d0d7de] p-2.5 text-[10px] font-semibold"
            >
              <I size={14} className="text-[#0f766e]" />
              {l as string}
            </span>
          );
        })}
      </div>
      <div className="rounded-xl border border-[#d0d7de] p-3">
        <p className="text-[8px] font-semibold tracking-wider text-[#667085]">OPTIONAL</p>
        <p className="text-[11px] font-semibold">Build your Credit profile</p>
        <p className="text-[9px] text-[#667085]">
          A financial identity you control. Separate from your financing, and you choose what to
          share.
        </p>
        <p className="mt-1 text-[10px] font-semibold text-[#0f766e]">Learn more ›</p>
      </div>
      <TabBar
        tabs={[
          ['Home', House],
          ['Apply', FilePlus],
          ['Payments', CreditCard],
          ['Profile', User],
        ]}
      />
    </div>
  );
}
