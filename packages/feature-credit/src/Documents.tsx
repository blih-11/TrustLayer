import { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { BarChart3, FileText, Pencil, ShieldCheck, Trash2, Upload, X } from 'lucide-react-native';
import { create } from 'zustand';
import type { Document, DocumentType, ExtractedField } from '@trustlayer/types';
import {
  api,
  errorMessage,
  relativeTime,
  useMutation,
  useQueryClient,
} from '@trustlayer/mobile-core';
import {
  Banner,
  Button,
  Card,
  ConfirmSheet,
  DetailScreen,
  EmptyState,
  IconCircle,
  ListGroup,
  Outcome,
  Pill,
  RadioOption,
  Row,
  SkeletonList,
  StepProgress,
  StepStatus,
  Text,
  TextField,
  useTheme,
  Working,
} from '@trustlayer/ui-native';
import { keys, useDocuments } from './hooks';

type Picked = { name: string; type: DocumentType; sizeKb: number };

/** The batch moving through U1 → U4. */
const useUpload = create<{
  type: DocumentType;
  files: Picked[];
  docs: Document[];
  set: (p: Partial<{ type: DocumentType; files: Picked[]; docs: Document[] }>) => void;
}>((set) => ({ type: 'invoice', files: [], docs: [], set: (p) => set(p) }));

const typeLabel: Record<DocumentType, string> = {
  invoice: 'Invoice',
  receipt: 'Receipt',
  bank_statement: 'Bank statement',
};
const back = () => router.back();
const steps = (n: number, label: string) => <StepProgress step={n} of={4} label={label} />;

/** U1 Upload documents · U1-a Files chosen */
export function UploadChooseScreen() {
  const t = useTheme();
  const params = useLocalSearchParams<{ type?: DocumentType }>();
  const { type, files, set } = useUpload();
  useEffect(() => {
    set({ type: params.type ?? 'invoice', files: [], docs: [] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = (more: Picked[]) =>
    set({ files: [...useUpload.getState().files, ...more].slice(0, 10) });

  const chooseFiles = async () => {
    const r = await DocumentPicker.getDocumentAsync({
      // Statements can also come as spreadsheets (CSV or Excel) exported from a bank or a ledger.
      type: [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'text/csv',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ],
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (r.canceled) return;
    add(
      r.assets.map((a) => ({ name: a.name, type, sizeKb: Math.round((a.size ?? 200_000) / 1024) })),
    );
  };
  const takePhoto = async () => {
    if (Platform.OS === 'web') return chooseFiles();
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const r = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (r.canceled) return;
    add(
      r.assets.map((a, i) => ({
        name: a.fileName ?? `Photo-${Date.now()}-${i}.jpg`,
        type,
        sizeKb: Math.round((a.fileSize ?? 900_000) / 1024),
      })),
    );
  };

  const chosen = files.length > 0;
  return (
    <DetailScreen
      title="Upload documents"
      onBack={back}
      footer={
        <Button
          label={chosen ? 'Read documents' : 'Continue'}
          disabled={!chosen}
          onPress={() => router.push('/credit/upload/reading')}
        />
      }
    >
      {steps(1, 'Choose')}
      <Text variant="heading2">
        {chosen
          ? `${files.length} ${files.length === 1 ? 'file' : 'files'} ready`
          : 'Add your documents'}
      </Text>
      <Text color="textSecondary">
        {chosen
          ? 'Check them, then we will read them for you.'
          : 'Choose the type, then take a photo or pick files.'}
      </Text>
      {!chosen && (
        <>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
            {(Object.keys(typeLabel) as DocumentType[]).map((k) => (
              <Pressable
                key={k}
                accessibilityRole="radio"
                accessibilityState={{ selected: type === k }}
                onPress={() => set({ type: k })}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 999,
                  backgroundColor: type === k ? t.color.brandAccent : t.color.surfacePrimary,
                  borderWidth: 1,
                  borderColor: type === k ? t.color.brandAccent : t.color.borderDefault,
                }}
              >
                <Text
                  variant="small"
                  weight="600"
                  style={{ color: type === k ? '#fff' : t.color.textPrimary }}
                >
                  {typeLabel[k]}
                </Text>
              </Pressable>
            ))}
          </View>
          <View
            style={{
              alignItems: 'center',
              gap: 10,
              padding: 24,
              borderRadius: 20,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: t.color.brandAccent + '80',
              backgroundColor: t.color.brandAccentSubtle,
            }}
          >
            <IconCircle Icon={Upload} size={52} />
            <Text weight="600">Take a photo or choose files</Text>
            <Text variant="small" color="textMuted">
              PDF, CSV, Excel, JPG or PNG · up to 10 files
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button variant="primary" fullWidth={false} label="Take photo" onPress={takePhoto} />
              <Button
                variant="outline"
                fullWidth={false}
                label="Choose files"
                onPress={chooseFiles}
              />
            </View>
          </View>
          <Banner tone="info">
            Flat, well-lit photos with all four corners visible read best.
          </Banner>
        </>
      )}
      {chosen && (
        <>
          <ListGroup>
            {files.map((f, i) => (
              <Row
                key={`${f.name}-${i}`}
                left={<IconCircle Icon={FileText} size={36} />}
                title={f.name}
                detail={`${typeLabel[f.type]} · ${f.sizeKb >= 1024 ? `${(f.sizeKb / 1024).toFixed(1)} MB` : `${f.sizeKb} KB`}`}
                chevron={false}
                right={
                  <Pressable
                    accessibilityLabel={`Remove ${f.name}`}
                    onPress={() => set({ files: files.filter((_, j) => j !== i) })}
                    hitSlop={8}
                  >
                    <X size={18} color={t.color.textMuted} />
                  </Pressable>
                }
              />
            ))}
          </ListGroup>
          <Button
            variant="ghost"
            fullWidth={false}
            label="+ Add more files"
            onPress={chooseFiles}
          />
        </>
      )}
    </DetailScreen>
  );
}

/** U2 Reading documents · U2-a Unreadable file */
export function UploadReadingScreen() {
  const qc = useQueryClient();
  const { files, set } = useUpload();
  const [done, setDone] = useState(0);
  const [choice, setChoice] = useState<'retake' | 'remove' | 'manual'>('retake');
  const read = useMutation({
    mutationFn: () => api.documents.upload(files),
    onSuccess: (docs) => {
      set({ docs });
      qc.invalidateQueries({ queryKey: keys.documents });
    },
  });
  useEffect(() => {
    read.mutate();
    const id = setInterval(() => setDone((d) => Math.min(files.length, d + 1)), 500);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const docs = read.data ?? [];
  const finished = read.isSuccess && done >= files.length;
  const bad = docs.filter((d) => d.status === 'unreadable');
  useEffect(() => {
    if (finished && bad.length === 0) router.replace('/credit/upload/check');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  if (finished && bad.length > 0) {
    const f = bad[0]!;
    return (
      <DetailScreen
        title="Upload documents"
        onBack={back}
        footer={
          <Button
            label="Continue"
            onPress={() => {
              if (choice === 'retake') return router.replace('/credit/upload');
              set({ docs: docs.filter((d) => d.id !== f.id || choice === 'manual') });
              if (choice === 'remove') api.documents.remove(f.id).catch(() => {});
              router.replace('/credit/upload/check');
            }}
          />
        }
      >
        {steps(2, 'Needs attention')}
        <Banner tone="danger">{`We could not read ${bad.length} file. The other ${docs.length - bad.length} are fine.`}</Banner>
        <Text variant="heading4">{f.name}</Text>
        <ListGroup>
          <RadioOption
            title="Retake the photo"
            detail="Flat, well lit, all corners visible"
            selected={choice === 'retake'}
            onPress={() => setChoice('retake')}
          />
          <RadioOption
            title="Remove this file"
            detail={`Continue with the other ${docs.length - 1}`}
            selected={choice === 'remove'}
            onPress={() => setChoice('remove')}
          />
          <RadioOption
            title="Enter the details myself"
            detail="Add the amount, date and vendor by hand"
            selected={choice === 'manual'}
            onPress={() => setChoice('manual')}
          />
        </ListGroup>
      </DetailScreen>
    );
  }

  return (
    <DetailScreen
      title="Upload documents"
      onBack={back}
      footer={
        <Button
          variant="outline"
          label="Notify me when ready"
          onPress={() => router.dismissTo('/credit/data')}
        />
      }
    >
      {steps(2, 'Reading')}
      {read.isError ? (
        <Banner tone="danger">{errorMessage(read.error)}</Banner>
      ) : (
        <Working
          title="Reading your documents"
          body="The AI reads each amount, date and name. You will check the details next."
        />
      )}
      <ListGroup>
        {files.map((f, i) => (
          <StepStatus
            key={`${f.name}-${i}`}
            label={f.name}
            state={i < done ? 'done' : i === done ? 'active' : 'waiting'}
          />
        ))}
      </ListGroup>
    </DetailScreen>
  );
}

/** U3 Check details · U3-a Duplicate found */
export function UploadCheckScreen() {
  const t = useTheme();
  const qc = useQueryClient();
  const { docs, set } = useUpload();
  const [edits, setEdits] = useState<Record<string, ExtractedField[]>>(() =>
    Object.fromEntries(docs.map((d) => [d.id, d.fields])),
  );
  const [editing, setEditing] = useState<string | null>(null);
  const dupe = docs.find((d) => d.duplicateOf);
  const [dupeChoice, setDupeChoice] = useState<'skip' | 'add' | null>(dupe ? null : 'add');

  const confirm = useMutation({
    mutationFn: async () => {
      for (const d of docs) {
        if (d.duplicateOf && dupeChoice === 'skip') {
          await api.documents.remove(d.id);
          continue;
        }
        await api.documents.update(d.id, { fields: edits[d.id], confirm: true });
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.documents });
      qc.invalidateQueries({ queryKey: ['summary'] });
      set({ docs: docs.filter((d) => !(d.duplicateOf && dupeChoice === 'skip')) });
      router.replace('/credit/upload/added');
    },
  });

  if (dupe && dupeChoice === null) {
    return (
      <DetailScreen
        title="Upload documents"
        onBack={back}
        footer={<Button label="Continue" onPress={() => setDupeChoice(choiceRef.v)} />}
      >
        {steps(3, 'Check details')}
        <Banner tone="warning">{`${dupe.name} looks like a document you already added.`}</Banner>
        <DupeChoice />
        <Banner tone="info">Duplicates can make income look higher than it is, so we ask.</Banner>
      </DetailScreen>
    );
  }

  return (
    <DetailScreen
      title="Upload documents"
      onBack={back}
      footer={
        <Button
          label="Confirm and add"
          loading={confirm.isPending}
          onPress={() => confirm.mutate()}
        />
      }
    >
      {steps(3, 'Check details')}
      <Text variant="heading2">Check what the AI read</Text>
      <Text color="textSecondary">Fix anything that looks wrong. You are the final word.</Text>
      {confirm.isError && <Banner tone="danger">{errorMessage(confirm.error)}</Banner>}
      {docs
        .filter((d) => !(d.duplicateOf && dupeChoice === 'skip'))
        .map((d) => {
          const fields = edits[d.id] ?? [];
          const sure = fields.every((f) => f.confident);
          return (
            <Card
              key={d.id}
              style={{
                gap: 4,
                borderColor: sure ? t.color.borderSubtle : t.color.statusWarning + '66',
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 4,
                }}
              >
                <Text weight="600">{d.name}</Text>
                <Pill
                  label={sure ? 'Confident' : 'Check this'}
                  tone={sure ? 'success' : 'warning'}
                />
              </View>
              {fields.map((f, i) => {
                const key = `${d.id}-${f.key}`;
                return editing === key ? (
                  <TextField
                    key={key}
                    label={f.label}
                    value={f.value}
                    autoFocus
                    onChangeText={(v) =>
                      setEdits((e) => ({
                        ...e,
                        [d.id]: fields.map((x, j) =>
                          j === i ? { ...x, value: v, confident: true } : x,
                        ),
                      }))
                    }
                    onBlur={() => setEditing(null)}
                  />
                ) : (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${f.label}`}
                    onPress={() => setEditing(key)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingVertical: 9,
                      gap: 8,
                      borderTopWidth: i ? 1 : 0,
                      borderTopColor: t.color.borderSubtle,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text variant="small" color="textMuted">
                        {f.label}
                      </Text>
                      <Text weight="600">{f.value}</Text>
                    </View>
                    {!f.confident && <Pill label="Check this" tone="warning" />}
                    <Pencil size={16} color={t.color.textMuted} />
                  </Pressable>
                );
              })}
            </Card>
          );
        })}
    </DetailScreen>
  );
}

const choiceRef: { v: 'skip' | 'add' } = { v: 'skip' };
function DupeChoice() {
  const [c, setC] = useState<'skip' | 'add'>('skip');
  choiceRef.v = c;
  return (
    <ListGroup>
      <RadioOption
        title="Skip the duplicate"
        detail="Keep your existing copy"
        selected={c === 'skip'}
        onPress={() => setC('skip')}
      />
      <RadioOption
        title="Add it anyway"
        detail="Counts as a separate document"
        selected={c === 'add'}
        onPress={() => setC('add')}
      />
    </ListGroup>
  );
}

/** U4 Documents added */
export function UploadAddedScreen() {
  const { docs } = useUpload();
  const inv = docs.filter((d) => d.type === 'invoice').length;
  const rec = docs.filter((d) => d.type === 'receipt').length;
  const st = docs.filter((d) => d.type === 'bank_statement').length;
  const parts = [
    inv && `${inv} ${inv === 1 ? 'invoice' : 'invoices'}`,
    rec && `${rec} ${rec === 1 ? 'receipt' : 'receipts'}`,
    st && `${st} ${st === 1 ? 'statement' : 'statements'}`,
  ].filter(Boolean);
  return (
    <DetailScreen
      footer={
        <>
          <Button label="Analyse again" onPress={() => router.replace('/credit/analyse')} />
          <Button variant="outline" label="Done" onPress={() => router.dismissTo('/credit/data')} />
        </>
      }
    >
      {steps(4, 'Added')}
      <Outcome
        Icon={ShieldCheck}
        title="Documents added"
        body="Your summary and analysis will include them."
      />
      <ListGroup>
        <Row
          left={<IconCircle Icon={FileText} size={36} />}
          title={`${docs.length} ${docs.length === 1 ? 'document' : 'documents'}`}
          detail={parts.join(' and ')}
          right={<Pill label="Read by AI" tone="info" />}
          chevron={false}
        />
        <Row
          left={<IconCircle Icon={BarChart3} size={36} />}
          title="Your summary"
          detail="Updated with the new data"
          chevron={false}
        />
      </ListGroup>
      <Banner tone="info">You can review or remove any document under Data.</Banner>
    </DetailScreen>
  );
}

/** C3-m Documents · C3-m-a empty */
export function DocumentsScreen() {
  const docs = useDocuments();
  return (
    <DetailScreen
      title="Invoices and receipts"
      onBack={back}
      footer={<Button label="Upload documents" onPress={() => router.push('/credit/upload')} />}
    >
      {docs.isPending ? (
        <SkeletonList />
      ) : docs.data!.length === 0 ? (
        <EmptyState
          Icon={FileText}
          title="No documents yet"
          body="Upload invoices and receipts. The AI reads the amounts, dates and who paid."
        />
      ) : (
        <ListGroup>
          {docs.data!.map((d) => (
            <Row
              key={d.id}
              left={<IconCircle Icon={FileText} size={36} />}
              title={d.name}
              detail={`${typeLabel[d.type]} · ${d.fields.find((f) => f.key === 'amount')?.value ?? ''} · added ${relativeTime(d.addedAt).toLowerCase()}`}
              onPress={() =>
                router.push({ pathname: '/credit/documents/[id]', params: { id: d.id } })
              }
            />
          ))}
        </ListGroup>
      )}
    </DetailScreen>
  );
}

/** C3-n Document */
export function DocumentScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const docs = useDocuments();
  const d = docs.data?.find((x) => x.id === id);
  const [ask, setAsk] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.documents.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.documents });
      qc.invalidateQueries({ queryKey: ['summary'] });
      router.back();
    },
  });
  if (!d) return null;
  return (
    <DetailScreen
      title="Document"
      onBack={back}
      footer={<Button variant="outline" label="Remove document" onPress={() => setAsk(true)} />}
    >
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconCircle Icon={FileText} size={44} />
        <View style={{ flex: 1 }}>
          <Text variant="heading4">{d.name}</Text>
          <Text
            variant="small"
            color="textMuted"
          >{`${typeLabel[d.type]} · added ${relativeTime(d.addedAt).toLowerCase()}`}</Text>
        </View>
        <Pill label="Read by AI" tone="info" />
      </Card>
      <ListGroup title="What the AI read">
        {d.fields.map((f) => (
          <Row key={f.key} title={f.value} detail={f.label} chevron={false} />
        ))}
      </ListGroup>
      <Text variant="small" color="textMuted">
        Something wrong? Remove the document and upload it again, or request a review from your
        result.
      </Text>
      <ConfirmSheet
        visible={ask}
        Icon={Trash2}
        title="Remove this document?"
        body="It will no longer count in your summary. Past analyses stay as they are."
        onClose={() => setAsk(false)}
      >
        <Button
          variant="danger"
          label="Remove"
          loading={remove.isPending}
          onPress={() => remove.mutate()}
        />
        <Button variant="outline" label="Keep it" onPress={() => setAsk(false)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}
