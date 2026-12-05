'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronsUpDown,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cn } from './cn';

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const toneBox: Record<Tone, string> = {
  success: 'border-status-success/40 bg-status-success-bg text-status-success',
  warning: 'border-status-warning/40 bg-status-warning-bg text-status-warning',
  danger: 'border-status-danger/40 bg-status-danger-bg text-status-danger',
  info: 'border-status-information/40 bg-status-information-bg text-status-information',
  neutral: 'border-border-default bg-background-secondary text-text-secondary',
};

/** Shape plus colour, so status never relies on colour alone. */
function ToneGlyph({ tone }: { tone: Tone }) {
  const c = 'shrink-0';
  if (tone === 'success')
    return <span className={cn(c, 'size-2 rounded-full bg-current')} aria-hidden />;
  if (tone === 'warning')
    return (
      <span
        className={cn(c, 'size-0 border-x-4 border-b-[7px] border-x-transparent border-b-current')}
        aria-hidden
      />
    );
  if (tone === 'danger')
    return <span className={cn(c, 'size-2 rotate-45 bg-current')} aria-hidden />;
  if (tone === 'info')
    return <span className={cn(c, 'size-2 rounded-full border-2 border-current')} aria-hidden />;
  return <span className={cn(c, 'h-0.5 w-2 bg-current')} aria-hidden />;
}

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        toneBox[tone],
        className,
      )}
    >
      <ToneGlyph tone={tone} />
      {children}
    </span>
  );
}

/** Soft pill used under stat figures: "↑ +9 this month". */
export function Trend({
  children,
  up,
  down,
}: {
  children: ReactNode;
  up?: boolean;
  down?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        up
          ? 'bg-status-success-bg text-status-success'
          : down
            ? 'bg-status-danger-bg text-status-danger'
            : 'bg-background-secondary text-text-secondary',
      )}
    >
      {up ? <ArrowUp size={12} /> : down ? <ArrowDown size={12} /> : '–'} {children}
    </span>
  );
}

export type Stat = {
  label: string;
  value: ReactNode;
  trend?: ReactNode;
  up?: boolean;
  down?: boolean;
  extra?: ReactNode;
  href?: string;
};

/** A row of figures in one card, separated by dividers. */
export function StatGroup({ stats, size = 'lg' }: { stats: Stat[]; size?: 'lg' | 'md' }) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-card border border-border-subtle bg-surface-primary lg:grid-cols-4">
      {stats.map((s, i) => {
        const inner = (
          <>
            <p className="text-sm text-text-secondary">{s.label}</p>
            <p
              className={cn(
                'font-semibold tracking-tight text-text-primary',
                size === 'lg' ? 'text-3xl' : 'text-2xl',
              )}
            >
              {s.value}
            </p>
            {s.trend && (
              <Trend up={s.up} down={s.down}>
                {s.trend}
              </Trend>
            )}
            {s.extra && <div className="w-full pt-1">{s.extra}</div>}
          </>
        );
        const cls = cn(
          'flex flex-col items-start gap-2 p-5',
          i > 0 && 'border-l border-border-subtle',
          i === 2 && 'max-lg:border-l-0 max-lg:border-t',
          i === 3 && 'max-lg:border-t',
        );
        return s.href ? (
          <a key={s.label} href={s.href} className={cn(cls, 'hover:bg-background-secondary')}>
            {inner}
          </a>
        ) : (
          <div key={s.label} className={cls}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

export function Banner({
  tone = 'info',
  title,
  children,
  action,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-xl border p-4', toneBox[tone], className)}
    >
      <span className="mt-1.5">
        <ToneGlyph tone={tone} />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-text-secondary">{children}</div>}
      </div>
      {action}
    </div>
  );
}

/** Card with a title row. */
export function Panel({
  title,
  action,
  children,
  className,
  flush,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section
      className={cn(
        'overflow-hidden rounded-card border border-border-subtle bg-surface-primary',
        className,
      )}
    >
      {(title || action) && (
        <header className="flex items-center justify-between gap-4 px-5 pt-5 pb-3">
          {typeof title === 'string' ? (
            <h2 className="text-base font-semibold text-text-primary">{title}</h2>
          ) : (
            title
          )}
          {action}
        </header>
      )}
      <div className={flush ? '' : 'px-5 pb-5'}>{children}</div>
    </section>
  );
}

export type Column<T> = {
  key: string;
  label: string;
  render: (row: T) => ReactNode;
  sort?: (row: T) => string | number;
  className?: string;
};

/** Plain data table with optional sorting. Rows can link or open on click. */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  sort,
  onSort,
  empty,
  caption,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (r: T) => string;
  onRowClick?: (r: T) => void;
  sort?: { key: string; dir: 'asc' | 'desc' } | null;
  onSort?: (key: string) => void;
  empty?: ReactNode;
  caption: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-background-secondary text-left">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                aria-sort={
                  sort?.key === c.key
                    ? sort.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : undefined
                }
                className={cn(
                  'px-4 py-3 text-xs font-semibold tracking-wide text-text-secondary uppercase',
                  c.className,
                )}
              >
                {c.sort && onSort ? (
                  <button
                    type="button"
                    onClick={() => onSort(c.key)}
                    className="inline-flex items-center gap-1 uppercase hover:text-text-primary"
                  >
                    {c.label}
                    {sort?.key === c.key ? (
                      sort.dir === 'asc' ? (
                        <ArrowUp size={12} />
                      ) : (
                        <ArrowDown size={12} />
                      )
                    ) : (
                      <ChevronsUpDown size={12} />
                    )}
                  </button>
                ) : (
                  c.label
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-10 text-center text-text-muted">
                {empty ?? 'Nothing to show.'}
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr
                key={rowKey(r)}
                onClick={onRowClick ? () => onRowClick(r) : undefined}
                className={cn(
                  'border-t border-border-subtle',
                  onRowClick && 'cursor-pointer hover:bg-background-primary',
                )}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-4 py-3.5 text-text-secondary', c.className)}>
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

/** Sort helper for DataTable. */
export function sortRows<T>(
  rows: T[],
  columns: Column<T>[],
  sort: { key: string; dir: 'asc' | 'desc' } | null,
) {
  const col = columns.find((c) => c.key === sort?.key);
  if (!col?.sort || !sort) return rows;
  const f = col.sort;
  return [...rows].sort((a, b) => {
    const x = f(a);
    const y = f(b);
    const r = x < y ? -1 : x > y ? 1 : 0;
    return sort.dir === 'asc' ? r : -r;
  });
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="flex gap-1 overflow-x-auto border-b border-border-subtle"
    >
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          type="button"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={cn(
            '-mb-px border-b-2 px-3 py-2.5 text-sm font-medium whitespace-nowrap',
            t.value === value
              ? 'border-brand-accent text-brand-accent'
              : 'border-transparent text-text-secondary hover:text-text-primary',
          )}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-text-muted">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Stepper({
  steps,
}: {
  steps: Array<{ label: string; state: 'done' | 'current' | 'waiting' | 'stopped' }>;
}) {
  return (
    <ol className="flex items-start">
      {steps.map((s, i) => (
        <li
          key={s.label}
          className="relative flex flex-1 flex-col items-center gap-2 text-center"
          aria-current={s.state === 'current' ? 'step' : undefined}
        >
          {i > 0 && (
            <span
              className={cn(
                'absolute top-3 right-1/2 h-0.5 w-full -translate-y-1/2',
                s.state === 'waiting' ? 'bg-border-subtle' : 'bg-brand-accent',
              )}
              aria-hidden
            />
          )}
          <span
            className={cn(
              'relative z-10 flex size-6 items-center justify-center rounded-full',
              s.state === 'done' && 'bg-status-success text-white',
              s.state === 'current' && 'border-2 border-brand-accent bg-surface-primary',
              s.state === 'waiting' && 'bg-border-subtle',
              s.state === 'stopped' && 'bg-status-danger text-white',
            )}
          >
            {s.state === 'done' && <Check size={14} strokeWidth={3} />}
            {s.state === 'current' && <span className="size-2 rounded-full bg-brand-accent" />}
            {s.state === 'stopped' && <X size={14} strokeWidth={3} />}
          </span>
          <span
            className={cn(
              'text-xs',
              s.state === 'current'
                ? 'font-semibold text-text-primary'
                : s.state === 'waiting'
                  ? 'text-text-muted'
                  : 'text-text-secondary',
            )}
          >
            {s.label}
            <span className="sr-only">{` (${s.state})`}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function KeyRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-border-subtle py-3 text-sm last:border-b-0">
      <dt className="text-text-secondary">{label}</dt>
      <dd className="text-right font-medium text-text-primary">{children}</dd>
    </div>
  );
}

/** Centred dialog with a focus trap on open and Escape to close. */
export function Modal({
  open,
  title,
  children,
  onClose,
  footer,
  wide,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-brand-primary/40 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'flex max-h-[90vh] w-full flex-col rounded-card bg-surface-primary shadow-modal',
          wide ? 'max-w-2xl' : 'max-w-md',
        )}
      >
        <header className="flex items-center justify-between border-b border-border-subtle px-5 py-4">
          <h2 className="text-base font-semibold">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-md p-1 text-text-muted hover:bg-background-secondary"
          >
            <X size={18} />
          </button>
        </header>
        <div className="flex flex-col gap-4 overflow-y-auto p-5">{children}</div>
        {footer && (
          <footer className="flex justify-end gap-2 border-t border-border-subtle px-5 py-4">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

/** Panel that slides in from the right (quick view, Ask, notifications). */
export function Drawer({
  open,
  title,
  children,
  onClose,
  dark,
  width = 'w-[420px]',
}: {
  open: boolean;
  title: ReactNode;
  children: ReactNode;
  onClose: () => void;
  dark?: boolean;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-brand-primary/40 p-3"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside
        role="dialog"
        aria-modal="true"
        className={cn(
          'flex h-full max-w-full flex-col overflow-hidden rounded-card shadow-modal',
          width,
          dark ? 'bg-[#0b1b2e] text-white' : 'bg-surface-primary',
        )}
      >
        <header
          className={cn(
            'flex items-center justify-between gap-3 border-b px-5 py-4',
            dark ? 'border-white/10' : 'border-border-subtle',
          )}
        >
          <div className="min-w-0">{title}</div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className={cn(
              'rounded-full p-1.5',
              dark
                ? 'bg-white/10 hover:bg-white/20'
                : 'text-text-muted hover:bg-background-secondary',
            )}
          >
            <X size={16} />
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </aside>
    </div>
  );
}

/** File picker that records file names only (the mock API never receives bytes). */
export function Dropzone({
  label,
  hint,
  files,
  onFiles,
  accept = '.pdf,.jpg,.jpeg,.png',
  error,
}: {
  label: string;
  hint: string;
  files: string[];
  onFiles: (names: string[]) => void;
  accept?: string;
  error?: string | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const add = (list: FileList | null) => {
    if (!list) return;
    const ok = [...list].filter((f) => f.size <= 10 * 1024 * 1024).map((f) => f.name);
    onFiles([...files, ...ok.filter((n) => !files.includes(n))]);
  };
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center gap-1.5 rounded-xl border border-dashed px-4 py-7 text-center hover:bg-background-primary',
          error ? 'border-status-danger' : 'border-border-default',
        )}
      >
        <Upload size={18} className="text-brand-accent" />
        <span className="text-sm font-medium text-text-primary">{label}</span>
        <span className="text-xs text-text-muted">{hint}</span>
      </button>
      <input
        ref={input}
        type="file"
        multiple
        accept={accept}
        className="sr-only"
        aria-label={label}
        onChange={(e) => add(e.target.files)}
      />
      {error && <p className="text-xs text-status-danger">{error}</p>}
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {files.map((f) => (
            <li
              key={f}
              className="inline-flex items-center gap-1.5 rounded-md bg-background-secondary px-2 py-1 text-xs"
            >
              {f}
              <button
                type="button"
                aria-label={`Remove ${f}`}
                onClick={() => onFiles(files.filter((x) => x !== f))}
              >
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function EmptyState({
  Icon,
  title,
  body,
  children,
}: {
  Icon: LucideIcon;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-brand-accent-subtle text-brand-accent">
        <Icon size={22} />
      </span>
      <p className="text-base font-semibold text-text-primary">{title}</p>
      <p className="max-w-sm text-sm text-text-secondary">{body}</p>
      {children}
    </div>
  );
}

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand-accent-subtle text-xs font-semibold text-brand-accent"
      style={{ width: size, height: size }}
      aria-hidden
    >
      {initials}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      className={cn('block animate-pulse rounded-md bg-background-secondary', className)}
      aria-hidden
    />
  );
}

export function NumberedSteps({ items }: { items: Array<{ title: string; body?: string }> }) {
  return (
    <ol className="flex flex-col gap-3">
      {items.map((s, i) => (
        <li key={s.title} className="flex gap-3">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-accent-subtle text-xs font-semibold text-brand-accent">
            {i + 1}
          </span>
          <div>
            <p className="text-sm text-text-primary">{s.title}</p>
            {s.body && <p className="text-xs text-text-muted">{s.body}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Pagination({
  page,
  pages,
  onPage,
  total,
  shown,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
  total: number;
  shown: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border-subtle px-4 py-3 text-sm">
      <p className="text-text-muted">{`Showing ${shown} of ${total}`}</p>
      <nav aria-label="Pages" className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="px-2 text-text-secondary disabled:opacity-40"
        >
          Previous
        </button>
        {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            type="button"
            aria-current={p === page ? 'page' : undefined}
            onClick={() => onPage(p)}
            className={cn(
              'size-8 rounded-md border text-sm',
              p === page
                ? 'border-brand-accent bg-brand-accent text-white'
                : 'border-border-default bg-surface-primary',
            )}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
          className="px-2 font-medium text-brand-accent disabled:opacity-40"
        >
          Next
        </button>
      </nav>
    </div>
  );
}
