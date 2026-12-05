'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiKey, ApiLog } from '@trustlayer/types';
import {
  Badge,
  Banner,
  Button,
  ButtonLink,
  DataTable,
  Field,
  Input,
  KeyRow,
  Modal,
  PageHeader,
  Panel,
  Skeleton,
  Sparkline,
  StatGroup,
  type Column,
} from '@trustlayer/ui-web';
import { ago, longDate } from '../../../../lib/format';
import { errorMessage, lenderApi } from '../../../../lib/lender/api';
import { lq } from '../../../../lib/lender/hooks';
import { LenderShell } from '../../../../lib/lender/Shell';

const logColumns: Column<ApiLog>[] = [
  {
    key: 'time',
    label: 'Time',
    render: (l) =>
      new Date(l.at).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
  },
  {
    key: 'endpoint',
    label: 'Endpoint',
    render: (l) => <span className="font-mono text-xs">{l.endpoint}</span>,
  },
  { key: 'method', label: 'Method', render: (l) => l.method },
  {
    key: 'status',
    label: 'Status',
    render: (l) => (
      <Badge
        tone={l.status < 300 ? 'success' : l.status === 409 ? 'warning' : 'danger'}
      >{`${l.status} ${l.statusText}`}</Badge>
    ),
  },
  { key: 'latency', label: 'Latency', render: (l) => `${l.latencyMs} ms` },
  { key: 'key', label: 'Key', render: (l) => (l.key === 'production' ? 'Production' : 'Sandbox') },
];

/** LD9 API management · LD9-a webhook failing */
function Api() {
  const qc = useQueryClient();
  const api = useQuery({ queryKey: lq.api, queryFn: lenderApi.api });
  const [rotate, setRotate] = useState<ApiKey | null>(null);
  const [secret, setSecret] = useState<{ env: string; value: string } | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [editHook, setEditHook] = useState(false);
  const [hookUrl, setHookUrl] = useState('');
  const refresh = () => qc.invalidateQueries({ queryKey: lq.api });
  const roll = useMutation({
    mutationFn: (env: ApiKey['env']) => lenderApi.rotateKey(env),
    onSuccess: (r) => (refresh(), setRotate(null), setSecret({ env: r.key.env, value: r.secret })),
  });
  const test = useMutation({ mutationFn: lenderApi.testWebhook, onSettled: refresh });
  const save = useMutation({
    mutationFn: () => lenderApi.updateWebhook(hookUrl.trim()),
    onSuccess: () => (refresh(), setEditHook(false)),
  });
  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      /* clipboard blocked */
    }
    setCopied(label);
    setTimeout(() => setCopied(null), 2000);
  };
  const x = api.data;
  return (
    <>
      <PageHeader
        title="API management"
        subtitle="Connect your loan origination system to TrustLayer. Keys are shown once, then masked."
        actions={
          <>
            <ButtonLink
              variant="outline"
              href="https://docs.trustlayer.example"
              target="_blank"
              rel="noreferrer"
            >
              Documentation
            </ButtonLink>
            <Button onClick={() => x && setRotate(x.keys.find((k) => k.env === 'sandbox')!)}>
              Create key
            </Button>
          </>
        }
      />
      {api.isError && <Banner tone="danger">{errorMessage(api.error)}</Banner>}
      {!x ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <>
          {x.webhook.status === 'failing' && (
            <Banner
              tone="danger"
              title="Webhook deliveries are failing"
              action={
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => (setHookUrl(x.webhook.url), setEditHook(true))}
                  >
                    Update endpoint
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={test.isPending}
                    onClick={() => test.mutate()}
                  >
                    Send test event
                  </Button>
                </div>
              }
            >
              {`${x.webhook.lastError}. Failing since ${ago(x.webhook.failingSince!)}. TrustLayer retries for 24 hours, then events are dropped.`}
            </Banner>
          )}
          {test.isSuccess && <Banner tone="success">{test.data.message}</Banner>}
          {test.isError && <Banner tone="danger">{errorMessage(test.error)}</Banner>}
          {secret && (
            <Banner
              tone="warning"
              title={`New ${secret.env} key. Copy it now; it won't be shown again.`}
              action={
                <Button size="sm" variant="outline" onClick={() => copy('secret', secret.value)}>
                  {copied === 'secret' ? 'Copied' : 'Copy'}
                </Button>
              }
            >
              <code className="font-mono break-all text-text-primary">{secret.value}</code>
            </Banner>
          )}
          <Panel
            title={
              <div>
                <h2 className="text-base font-semibold">API credentials</h2>
                <p className="text-xs text-text-muted">
                  Use the sandbox key with test data. Production keys only return consented borrower
                  data.
                </p>
              </div>
            }
            flush
          >
            <ul>
              {x.keys.map((k) => (
                <li
                  key={k.id}
                  className="flex flex-wrap items-center gap-3 border-t border-border-subtle px-5 py-4"
                >
                  <div className="min-w-48 flex-1">
                    <p className="text-sm font-semibold">
                      {k.env === 'production' ? 'Production key' : 'Sandbox key'}
                    </p>
                    <p className="text-xs text-text-muted">{`Created ${longDate(k.createdAt)} · ${k.lastUsedAt ? `Last used ${ago(k.lastUsedAt).toLowerCase()}` : 'Not used yet'}`}</p>
                  </div>
                  <code className="rounded-md bg-background-secondary px-3 py-1.5 font-mono text-xs">
                    {k.masked}
                  </code>
                  <Badge tone="success">Active</Badge>
                  <Button size="sm" variant="outline" onClick={() => copy(k.id, k.masked)}>
                    {copied === k.id ? 'Copied' : 'Copy'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setRotate(k)}>
                    Rotate
                  </Button>
                </li>
              ))}
            </ul>
          </Panel>
          <StatGroup
            size="md"
            stats={[
              {
                label: 'Requests this month',
                value: x.requests.toLocaleString('en-NG'),
                trend: `+${x.requestsTrend}% vs last month`,
                up: true,
                extra: <Sparkline values={x.sparks.requests} />,
              },
              {
                label: 'Error rate',
                value: `${x.errorRate}%`,
                trend: 'No change vs last month',
                extra: <Sparkline values={x.sparks.errors} filled={false} />,
              },
              {
                label: 'Average latency',
                value: `${x.latencyMs} ms`,
                trend: 'Same as last month',
                extra: <Sparkline values={x.sparks.latency} filled={false} />,
              },
              {
                label: 'Webhook deliveries',
                value: x.webhookDeliveries.toLocaleString('en-NG'),
                trend: `${x.webhookRate}% delivered`,
                down: x.webhook.status === 'failing',
                extra: <Sparkline values={x.sparks.webhooks} filled={false} />,
              },
            ]}
          />
          <Panel
            title="Webhook"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => (setHookUrl(x.webhook.url), setEditHook(true))}
              >
                Edit
              </Button>
            }
          >
            <dl>
              <KeyRow label="Endpoint">
                <span className="font-mono text-xs break-all">{x.webhook.url}</span>
              </KeyRow>
              <KeyRow label="Status">
                <Badge tone={x.webhook.status === 'healthy' ? 'success' : 'danger'}>
                  {x.webhook.status === 'healthy' ? 'Healthy' : 'Failing'}
                </Badge>
              </KeyRow>
              <KeyRow label="Events">{x.webhook.events.join(', ')}</KeyRow>
            </dl>
          </Panel>
          <Panel
            title="Recent requests"
            flush
            action={
              <Link
                href="/lender/api/logs"
                className="text-sm font-medium text-brand-accent hover:underline"
              >
                Open request logs
              </Link>
            }
          >
            <DataTable
              caption="Recent API requests"
              rows={x.recent}
              rowKey={(l) => l.id}
              columns={logColumns}
            />
          </Panel>
        </>
      )}
      <Modal
        open={!!rotate}
        title={rotate ? `Rotate the ${rotate.env} key?` : ''}
        onClose={() => setRotate(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setRotate(null)}>
              Cancel
            </Button>
            <Button
              variant={rotate?.env === 'production' ? 'danger' : 'primary'}
              loading={roll.isPending}
              onClick={() => rotate && roll.mutate(rotate.env)}
            >
              Rotate key
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">
          {rotate?.env === 'production'
            ? 'The current production key stops working immediately. Update your loan origination system with the new key straight away, or live requests will fail.'
            : 'The current sandbox key stops working. You get a new key to copy once.'}
        </p>
        {roll.isError && <Banner tone="danger">{errorMessage(roll.error)}</Banner>}
      </Modal>
      <Modal
        open={editHook}
        title="Webhook endpoint"
        onClose={() => setEditHook(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditHook(false)}>
              Cancel
            </Button>
            <Button loading={save.isPending} onClick={() => save.mutate()}>
              Save endpoint
            </Button>
          </>
        }
      >
        {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
        <Field
          label="Endpoint URL"
          htmlFor="hook"
          hint="Must use https and return 2xx within 10 seconds"
        >
          <Input
            id="hook"
            type="url"
            value={hookUrl}
            onChange={(e) => setHookUrl(e.target.value)}
          />
        </Field>
      </Modal>
    </>
  );
}

export default function ApiPage() {
  return (
    <LenderShell area="api" title="API management" breadcrumb={['Integration', 'API management']}>
      <Api />
    </LenderShell>
  );
}
