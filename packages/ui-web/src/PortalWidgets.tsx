'use client';
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Bell, Gem, LogOut, Search, SendHorizontal } from 'lucide-react';
import type { AskAnswer } from '@trustlayer/types';
import { Button } from './Button';
import { Avatar, Drawer, EmptyState } from './Display';

type LinkLike = ComponentType<{
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}>;
type Notice = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  unread: boolean;
  href: string | null;
};

function ago(iso: string) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'Yesterday' : `${d} days ago`;
}

export function SearchBox({
  placeholder,
  onSearch,
}: {
  placeholder: string;
  onSearch: (q: string) => void;
}) {
  const [q, setQ] = useState('');
  return (
    <form
      role="search"
      className="relative hidden md:block"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(q.trim());
      }}
    >
      <Search
        size={16}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
      />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-64 rounded-lg border border-transparent bg-background-secondary py-2 pr-3 pl-9 text-sm outline-none focus:border-focus-ring focus:bg-surface-primary"
      />
    </form>
  );
}

/** Bell with an unread dot that opens the notifications drawer. */
export function NotificationsButton({
  notices,
  onReadAll,
  reading,
  Link,
}: {
  notices: Notice[] | undefined;
  onReadAll: () => void;
  reading?: boolean;
  Link: LinkLike;
}) {
  const [open, setOpen] = useState(false);
  const unread = notices?.filter((n) => n.unread).length ?? 0;
  return (
    <>
      <button
        type="button"
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        onClick={() => setOpen(true)}
        className="relative rounded-lg border border-border-default p-2 hover:bg-background-secondary"
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 size-2 rounded-full bg-status-danger" />
        )}
      </button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title={<p className="font-semibold">Notifications</p>}
      >
        <div className="flex items-center justify-between px-5 pt-3">
          <p className="text-xs text-text-muted">{unread ? `${unread} unread` : 'All read'}</p>
          {unread > 0 && (
            <Button variant="link" size="sm" loading={reading} onClick={onReadAll}>
              Mark all as read
            </Button>
          )}
        </div>
        <ul className="flex flex-col p-3">
          {(notices ?? []).map((n) => (
            <li key={n.id}>
              <Link
                href={n.href ?? '#'}
                onClick={() => setOpen(false)}
                className="flex gap-3 rounded-lg p-3 hover:bg-background-secondary"
              >
                <span
                  className={`mt-1.5 size-2 shrink-0 rounded-full ${n.unread ? 'bg-brand-accent' : 'bg-transparent'}`}
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-text-primary">{n.title}</span>
                  <span className="block text-sm text-text-secondary">{n.body}</span>
                  <span className="block text-xs text-text-muted">{ago(n.createdAt)}</span>
                </span>
              </Link>
            </li>
          ))}
          {notices?.length === 0 && (
            <EmptyState Icon={Bell} title="No notifications" body="Updates show here." />
          )}
        </ul>
      </Drawer>
    </>
  );
}

export function UserMenu({
  name,
  onSignOut,
  children,
}: {
  name: string;
  onSignOut: () => void;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        onClick={() => setOpen(!open)}
        className="rounded-full"
      >
        <Avatar name={name} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-52 rounded-xl border border-border-subtle bg-surface-primary p-1 shadow-dropdown"
        >
          {children}
          <button
            role="menuitem"
            type="button"
            onClick={onSignOut}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-background-secondary"
          >
            <LogOut size={16} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** TrustLayer Ask: floating button plus a dark side panel. Scope and wording come from the portal. */
export function AskPanel({
  subtitle,
  heading,
  intro,
  prompts,
  footnote,
  ask,
  open: controlledOpen,
  onOpenChange,
  hideButton,
}: {
  subtitle: string;
  heading: string;
  intro: string;
  prompts: string[];
  footnote: string;
  ask: (q: string) => Promise<AskAnswer>;
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
  hideButton?: boolean;
}) {
  const [own, setOwn] = useState(false);
  const open = controlledOpen ?? own;
  const setOpen = onOpenChange ?? setOwn;
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [thread, setThread] = useState<Array<{ q: string; a?: AskAnswer; error?: string }>>([]);
  const send = async (text: string) => {
    const v = text.trim();
    if (!v || busy) return;
    setThread((t) => [...t, { q: v }]);
    setQ('');
    setBusy(true);
    try {
      const a = await ask(v);
      setThread((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, a } : x)));
    } catch (e) {
      setThread((t) =>
        t.map((x, i) =>
          i === t.length - 1
            ? { ...x, error: e instanceof Error ? e.message : 'Something went wrong.' }
            : x,
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {!hideButton && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-6 bottom-6 z-30 flex items-center gap-2 rounded-full border border-brand-accent/40 bg-[#0b1b2e] px-5 py-3 text-sm font-semibold text-white shadow-modal hover:brightness-125"
        >
          <Gem size={18} className="text-[#5eead4]" /> Ask TrustLayer
        </button>
      )}
      <Drawer
        dark
        open={open}
        onClose={() => setOpen(false)}
        title={
          <div className="flex items-center gap-3">
            <Gem size={22} className="text-[#5eead4]" />
            <div>
              <p className="font-semibold">TrustLayer Ask</p>
              <p className="text-xs text-white/60">{subtitle}</p>
            </div>
          </div>
        }
      >
        <div className="flex flex-1 flex-col gap-4 p-5" aria-live="polite">
          {thread.length === 0 ? (
            <>
              <div className="flex flex-col items-center gap-2 py-6 text-center">
                <Gem size={44} className="text-[#5eead4]" />
                <p className="text-lg font-semibold">{heading}</p>
                <p className="text-sm text-white/70">{intro}</p>
              </div>
              <p className="text-xs font-semibold tracking-wider text-[#5eead4] uppercase">
                Try asking
              </p>
              {prompts.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => send(p)}
                  className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left text-sm hover:bg-white/10"
                >
                  {p}
                </button>
              ))}
            </>
          ) : (
            thread.map((m, i) => (
              <div key={i} className="flex flex-col gap-2">
                <p className="max-w-[85%] self-end rounded-xl bg-[#0f766e] px-4 py-2 text-sm">
                  {m.q}
                </p>
                {m.a ? (
                  <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
                    <p>{m.a.text}</p>
                    {m.a.sources.length > 0 && (
                      <p className="mt-2 text-xs text-white/50">{`Sources: ${m.a.sources.join(', ')}`}</p>
                    )}
                  </div>
                ) : m.error ? (
                  <p className="text-sm text-red-300">{m.error}</p>
                ) : (
                  <p className="text-sm text-white/60">Thinking…</p>
                )}
              </div>
            ))
          )}
        </div>
        <form
          className="sticky bottom-0 flex flex-col gap-2 bg-[#0b1b2e] p-4"
          onSubmit={(e) => {
            e.preventDefault();
            send(q);
          }}
        >
          <div className="flex items-center gap-2 rounded-full border border-[#5eead4]/40 bg-white/5 py-1.5 pr-1.5 pl-4">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Ask TrustLayer"
              placeholder="Ask TrustLayer…"
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-white/40"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={busy}
              className="rounded-full bg-[#14b8a6] p-2 text-[#0b1b2e] disabled:opacity-50"
            >
              <SendHorizontal size={16} />
            </button>
          </div>
          <p className="text-center text-[11px] text-white/50">{footnote}</p>
        </form>
      </Drawer>
    </>
  );
}

/** Restricted-area page body (HP17-style). */
export function Restricted({
  role,
  homeHref,
  Link,
}: {
  role: string;
  homeHref: string;
  Link: LinkLike;
}) {
  return (
    <div className="rounded-card border border-border-subtle bg-surface-primary">
      <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-brand-accent-subtle text-brand-accent">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </span>
        <p className="text-base font-semibold text-text-primary">
          You don&apos;t have access to this page
        </p>
        <p className="max-w-sm text-sm text-text-secondary">{`Your role (${role}) can't open this area. Ask your administrator if you need access.`}</p>
        <Link
          href={homeHref}
          className="mt-1 inline-flex min-h-10 items-center rounded-lg border border-border-default px-4 text-sm font-semibold hover:bg-background-secondary"
        >
          Go to your home page
        </Link>
      </div>
    </div>
  );
}
