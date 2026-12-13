'use client';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { AppId } from './apps';

const FAQS: Record<AppId, [string, string][]> = {
  health: [
    [
      'Do I have to download the app?',
      'Yes. Your request, offer and payments are handled in the app, so everything stays private to you.',
    ],
    [
      'Do I need to create a separate Credit account?',
      'No separate sign-up. When you apply, you link your TrustLayer Credit profile inside the Healthcare app so we can check what you can afford, then a TrustLayer officer approves the request. No profile yet? We set one up with you in a few steps.',
    ],
    [
      'What if the link does not work?',
      'Download TrustLayer Healthcare from the store and sign in with the phone number your hospital has. Your request will be waiting.',
    ],
  ],
  credit: [
    [
      'Do I have to download the app?',
      'Yes. Your profile is built and managed in the app, so everything stays private to you.',
    ],
    [
      'Will a lender see my profile automatically?',
      'No. A lender sees it only when you give permission for a specific request.',
    ],
    [
      'Can I use the same sign-in for Healthcare?',
      'Yes. Both apps share one secure TrustLayer sign-in.',
    ],
  ],
};

export function Faq({ app }: { app: AppId }) {
  const [open, setOpen] = useState(0);
  return (
    <ul className="flex flex-col gap-3">
      {FAQS[app].map(([q, a], i) => {
        const isOpen = open === i;
        return (
          <li
            key={q}
            className={`rounded-2xl border bg-white ${isOpen ? 'border-[#2fc9b7]/60' : 'border-[#e4e7ec]'}`}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? -1 : i)}
              className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold"
            >
              {q}
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full transition ${isOpen ? 'rotate-180 bg-[#2fc9b7] text-[#0a1327]' : 'bg-[#f2f4f7] text-[#344054]'}`}
              >
                <ChevronDown size={16} />
              </span>
            </button>
            {isOpen && <p className="px-5 pb-5 text-sm text-[#475467]">{a}</p>}
          </li>
        );
      })}
    </ul>
  );
}
