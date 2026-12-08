'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Banner,
  Button,
  ButtonLink,
  Dropzone,
  Field,
  NumberedSteps,
  PageHeader,
  Panel,
  Select,
  Textarea,
} from '@trustlayer/ui-web';
import { errorMessage, hospitalApi } from '../../../../../lib/hospital/api';
import { hq, useSettlements } from '../../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../../lib/hospital/Shell';
import { settlementStatus } from '../../../../../lib/hospital/status';

const issues = [
  'Settlement failed',
  'Amount is different from approved',
  'Money not received',
  'Paid to the wrong account',
  'Duplicate settlement',
  'Something else',
];

function DisputeForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const settlements = useSettlements();
  const preset = useSearchParams().get('settlement') ?? '';
  const [settlementId, setSettlementId] = useState(preset);
  const [issueType, setIssueType] = useState('');
  const [description, setDescription] = useState('');
  const [evidence, setEvidence] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const selected = settlements.data?.find((s) => s.id === settlementId);
  const send = useMutation({
    mutationFn: () =>
      hospitalApi.raiseDispute({
        settlementId,
        issueType,
        description: description.trim(),
        evidence,
      }),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: hq.settlements });
      qc.invalidateQueries({ queryKey: hq.disputes });
      qc.invalidateQueries({ queryKey: hq.requests });
      router.push(`/hospital/settlements?dispute=${d.reference}`);
    },
  });
  const errors = {
    settlement: !settlementId ? 'Choose the settlement.' : null,
    issue: !issueType ? 'Choose the closest match.' : null,
    description:
      description.trim().length < 10 ? 'Describe what happened in a sentence or two.' : null,
  };
  const valid = !errors.settlement && !errors.issue && !errors.description;
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (valid) send.mutate();
      }}
    >
      <PageHeader
        title="Submit a settlement dispute"
        subtitle="Tell us what went wrong. Operations will review it and update you here and by email."
        actions={
          <>
            <ButtonLink variant="outline" href="/hospital/settlements">
              Cancel
            </ButtonLink>
            <Button type="submit" loading={send.isPending}>
              Submit dispute
            </Button>
          </>
        }
      />
      {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <Panel>
          <div className="flex flex-col gap-4 pt-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Settlement"
                htmlFor="settlement"
                hint={
                  selected
                    ? settlementStatus[selected.status].label + ' settlement'
                    : 'The payment this is about'
                }
                error={tried ? errors.settlement : null}
              >
                <Select
                  id="settlement"
                  value={settlementId}
                  invalid={tried && !!errors.settlement}
                  onChange={(e) => setSettlementId(e.target.value)}
                >
                  <option value="">Select settlement</option>
                  {(settlements.data ?? [])
                    .filter((s) => s.status !== 'disputed')
                    .map((s) => (
                      <option
                        key={s.id}
                        value={s.id}
                      >{`${s.reference} · ${s.transactionRef}`}</option>
                    ))}
                </Select>
              </Field>
              <Field
                label="Issue type"
                htmlFor="issue"
                hint="Choose the closest match"
                error={tried ? errors.issue : null}
              >
                <Select
                  id="issue"
                  value={issueType}
                  invalid={tried && !!errors.issue}
                  onChange={(e) => setIssueType(e.target.value)}
                >
                  <option value="">Select issue</option>
                  {issues.map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field
              label="Describe the issue"
              htmlFor="desc"
              hint="Include dates and amounts. Do not include patient clinical details."
              error={tried ? errors.description : null}
            >
              <Textarea
                id="desc"
                placeholder="What happened?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
            <Dropzone
              label="Attach evidence"
              hint="Bank statement, receipt or screenshot · up to 10 MB"
              files={evidence}
              onFiles={setEvidence}
            />
          </div>
        </Panel>
        <Panel title="What happens next">
          <NumberedSteps
            items={[
              { title: 'You get a dispute reference', body: 'Use it to follow up with support.' },
              { title: 'Operations reviews it', body: 'We check the settlement and bank records.' },
              { title: 'We update you', body: 'You are notified here and by email.' },
            ]}
          />
        </Panel>
      </div>
    </form>
  );
}

/** HP11 Submit settlement dispute */
export default function DisputePage() {
  return (
    <HospitalShell area="settlements" title="Settlement" breadcrumb={['Settlement', 'Dispute']}>
      <Suspense>
        <DisputeForm />
      </Suspense>
    </HospitalShell>
  );
}
