'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banner,
  Button,
  Dropzone,
  Field,
  Input,
  KeyRow,
  NumberedSteps,
  PageHeader,
  Panel,
  Select,
} from '@trustlayer/ui-web';
import { naira } from '../../../../../lib/format';
import { errorMessage, hospitalApi } from '../../../../../lib/hospital/api';
import { hq } from '../../../../../lib/hospital/hooks';
import { HospitalShell } from '../../../../../lib/hospital/Shell';
import { useMe } from '../../../../../lib/hospital/session';

const categories = [
  'Surgery',
  'Maternity',
  'Imaging',
  'Dental',
  'Cardiology',
  'Physiotherapy',
  'Orthopaedics',
  'ENT',
  'Eye care',
  'Other',
];

type Errors = Partial<Record<'patient' | 'category' | 'branch' | 'cost' | 'documents', string>>;

/** HP8 Create financing request · HP8-a needs attention */
function NewRequest() {
  const { staff, hospital } = useMe();
  const router = useRouter();
  const qc = useQueryClient();
  const [lookup, setLookup] = useState('');
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState('');
  const [branchId, setBranchId] = useState(
    staff.branchId ?? (hospital.branches.length === 1 ? hospital.branches[0]!.id : ''),
  );
  const [cost, setCost] = useState('');
  const [billReference, setBillReference] = useState('');
  const [note, setNote] = useState('');
  const [documents, setDocuments] = useState<string[]>([]);
  const [tried, setTried] = useState<false | 'draft' | 'submit'>(false);

  useEffect(() => {
    const t = setTimeout(() => setTerm(lookup.replace(/\D/g, '').length >= 6 ? lookup : ''), 400);
    return () => clearTimeout(t);
  }, [lookup]);
  const patient = useQuery({
    queryKey: ['h', 'lookup', term],
    queryFn: () => hospitalApi.lookupPatient(term),
    enabled: !!term,
  });
  const found = patient.data?.found ? patient.data : null;
  const amount = Number(cost.replace(/\D/g, '')) || 0;

  const create = useMutation({
    mutationFn: (draft: boolean) =>
      hospitalApi.createRequest({
        patientId: found!.patientId!,
        patientLabel: found!.label!,
        maskedPhone: found!.maskedPhone!,
        treatmentCategory: category,
        branchId,
        totalCost: amount,
        billReference: billReference.trim() || undefined,
        note: note.trim() || undefined,
        documents,
        draft,
      }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: hq.requests });
      qc.invalidateQueries({ queryKey: hq.dashboard });
      router.push(`/hospital/requests/${r.id}?created=${r.status === 'draft' ? 'draft' : '1'}`);
    },
  });

  const check = (draft: boolean): Errors => {
    const e: Errors = {};
    if (!found) e.patient = 'Find the patient by phone number or ID.';
    if (!draft) {
      if (!category) e.category = 'Choose a treatment category.';
      if (!branchId) e.branch = 'Choose the branch.';
      if (!amount) e.cost = 'Enter the total billed amount.';
      else if (amount < 10_000) e.cost = 'The minimum is ₦10,000.';
      if (!documents.length) e.documents = 'Upload the invoice or estimate.';
    }
    return e;
  };
  /** Errors show after the first attempt and update as fields are fixed. */
  const errors: Errors = tried ? check(tried === 'draft') : {};
  const validate = (draft: boolean) => {
    setTried(draft ? 'draft' : 'submit');
    if (Object.keys(check(draft)).length === 0) create.mutate(draft);
    else setTimeout(() => document.getElementById('form-errors')?.focus());
  };
  const problems = Object.values(errors).filter(Boolean);

  return (
    <>
      <PageHeader
        title="New financing request"
        subtitle="The patient receives a link to give consent. You never see their financial details."
        actions={
          <>
            <Button
              variant="outline"
              loading={create.isPending && create.variables === true}
              onClick={() => validate(true)}
            >
              Save draft
            </Button>
            <Button
              loading={create.isPending && create.variables === false}
              onClick={() => validate(false)}
            >
              Submit request
            </Button>
          </>
        }
      />
      {problems.length > 0 && (
        <div id="form-errors" tabIndex={-1}>
          <Banner
            tone="danger"
            title={`${problems.length} ${problems.length === 1 ? 'thing needs' : 'things need'} attention`}
          >
            <ul className="list-disc pl-4">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Banner>
        </div>
      )}
      {create.isError && <Banner tone="danger">{errorMessage(create.error)}</Banner>}
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_340px]">
        <Panel>
          <div className="flex flex-col gap-6 pt-5">
            <section className="flex flex-col gap-4">
              <h2 className="text-base font-semibold">Patient</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Patient phone number or ID"
                  htmlFor="patient"
                  hint="Use a permitted identifier"
                  error={errors.patient}
                >
                  <Input
                    id="patient"
                    inputMode="tel"
                    placeholder="Search by phone number or ID"
                    value={lookup}
                    invalid={!!errors.patient}
                    onChange={(e) => setLookup(e.target.value)}
                  />
                </Field>
                <div aria-live="polite">
                  {patient.isFetching ? (
                    <div className="rounded-xl bg-background-secondary p-4 text-sm text-text-muted">
                      Looking up the patient…
                    </div>
                  ) : found ? (
                    <div className="rounded-xl bg-brand-accent-subtle p-4">
                      <p className="text-xs font-medium text-brand-accent">Patient found</p>
                      <p className="text-sm font-medium">{`${found.label} · ${found.maskedPhone}`}</p>
                      <p className="text-xs text-text-muted">
                        Details are masked to protect the patient.
                      </p>
                    </div>
                  ) : patient.data && !patient.data.found ? (
                    <div className="rounded-xl bg-status-warning-bg p-4 text-sm">
                      <p className="font-medium text-status-warning">No TrustLayer account found</p>
                      <p className="text-xs text-text-secondary">
                        Ask the patient to download TrustLayer Healthcare and sign up, then search
                        again.
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </section>
            <hr className="border-border-subtle" />
            <section className="flex flex-col gap-4">
              <h2 className="text-base font-semibold">Treatment and billing</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <Field
                  label="Treatment category"
                  htmlFor="category"
                  hint="Used for billing only"
                  error={errors.category}
                >
                  <Select
                    id="category"
                    value={category}
                    invalid={!!errors.category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Branch"
                  htmlFor="branch"
                  hint="Where treatment takes place"
                  error={errors.branch}
                >
                  <Select
                    id="branch"
                    value={branchId}
                    invalid={!!errors.branch}
                    disabled={!!staff.branchId}
                    onChange={(e) => setBranchId(e.target.value)}
                  >
                    <option value="">Select branch</option>
                    {hospital.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="Total treatment cost (₦)"
                  htmlFor="cost"
                  hint="Full billed amount"
                  error={errors.cost}
                >
                  <Input
                    id="cost"
                    inputMode="numeric"
                    placeholder="Enter amount"
                    value={amount ? amount.toLocaleString('en-NG') : cost}
                    invalid={!!errors.cost}
                    onChange={(e) => setCost(e.target.value)}
                  />
                </Field>
                <Field
                  label="Bill reference (optional)"
                  htmlFor="bill"
                  hint="Your internal bill number"
                >
                  <Input
                    id="bill"
                    placeholder="e.g. INV-2041"
                    value={billReference}
                    onChange={(e) => setBillReference(e.target.value)}
                  />
                </Field>
              </div>
              <Field
                label="Treatment note"
                htmlFor="note"
                hint="Billing description only. Do not enter clinical details."
              >
                <Input
                  id="note"
                  placeholder="Billing description"
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </Field>
              <Dropzone
                label="Upload invoice or estimate"
                hint="PDF, JPG or PNG up to 10 MB"
                files={documents}
                onFiles={setDocuments}
                error={errors.documents}
              />
            </section>
          </div>
        </Panel>
        <div className="flex flex-col gap-4">
          <Panel title="Summary">
            <dl>
              <KeyRow label="Reference">Generated on submit</KeyRow>
              <KeyRow label="Patient">{found?.label ?? 'Not found yet'}</KeyRow>
              <KeyRow label="Category">{category || 'Not selected'}</KeyRow>
              <KeyRow label="Total cost">{naira(amount)}</KeyRow>
            </dl>
          </Panel>
          <Panel title="What happens next">
            <NumberedSteps
              items={[
                { title: 'Patient receives a secure link' },
                { title: 'Patient gives consent' },
                { title: 'Assessment and financing offer' },
              ]}
            />
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function NewRequestPage() {
  return (
    <HospitalShell
      area="createRequest"
      title="Financing requests"
      breadcrumb={['Financing requests', 'New']}
    >
      <NewRequest />
    </HospitalShell>
  );
}
