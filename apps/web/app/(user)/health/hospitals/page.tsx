'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Search } from 'lucide-react';
import { api } from '../../../../lib/user/api';
import { useRequireSession } from '../../../../lib/user/auth';
import { AppShell } from '../../../../lib/user/AppShell';

/** Basic access: browse participating hospitals */
export default function Hospitals() {
  const ok = useRequireSession('health');
  const [q, setQ] = useState('');
  const list = useQuery({
    queryKey: ['hospitals', q],
    queryFn: () => api.health.hospitals(q),
    enabled: ok,
  });
  return (
    <AppShell product="health" title="Hospitals" crumb="Participating hospitals">
      <label className="flex items-center gap-2 rounded-xl border border-border-default bg-surface-primary px-4 py-3">
        <Search size={16} className="text-text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name or area"
          className="flex-1 bg-transparent text-sm outline-none"
        />
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        {(list.data ?? []).map((h) => (
          <div
            key={h.id}
            className="flex flex-col gap-2 rounded-2xl border border-border-subtle bg-surface-primary p-5"
          >
            <p className="font-semibold text-text-primary">{h.name}</p>
            <p className="text-xs text-text-muted">{h.category}</p>
            <p className="flex items-center gap-1.5 text-sm text-text-secondary">
              <MapPin size={14} /> {h.area}, {h.city}
            </p>
            <p className="text-xs text-text-muted">{h.services.slice(0, 4).join(' · ')}</p>
          </div>
        ))}
        {list.data?.length === 0 && (
          <p className="text-sm text-text-muted">No hospitals match “{q}”.</p>
        )}
      </div>
    </AppShell>
  );
}
