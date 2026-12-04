import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Bell, HandHeart, HelpCircle, LifeBuoy, MessageSquare, Receipt } from 'lucide-react-native';
import type { SupportRequest } from '@trustlayer/types';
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
  DetailScreen,
  EmptyState,
  IconCircle,
  ListGroup,
  Outcome,
  Pill,
  RadioOption,
  Row,
  SkeletonList,
  Text,
  TextField,
  type Tone,
} from '@trustlayer/ui-native';
import { hk, useNotices, useSupport } from './hooks';

const back = () => router.back();
const go = (href: string) => router.push(href as never);
const statusPill: Record<SupportRequest['status'], { label: string; tone: Tone }> = {
  open: { label: 'Open', tone: 'info' },
  replied: { label: 'Replied', tone: 'success' },
  closed: { label: 'Closed', tone: 'neutral' },
};
const kindIcon = { question: HelpCircle, payment_issue: Receipt, assistance: HandHeart } as const;

/** H11 Support · H11-a no requests */
export function SupportScreen() {
  const support = useSupport();
  return (
    <DetailScreen
      title="Support"
      onBack={back}
      footer={<Button label="Contact us" onPress={() => go('/health/support/new')} />}
    >
      <ListGroup>
        <Row
          left={<IconCircle Icon={HandHeart} size={36} />}
          title="I'm struggling to pay"
          detail="Talk to us before a payment is late"
          onPress={() => go('/health/support/assistance')}
        />
        <Row
          left={<IconCircle Icon={Receipt} size={36} />}
          title="A payment went wrong"
          onPress={() => go('/health/support/new?kind=payment_issue')}
        />
        <Row
          left={<IconCircle Icon={HelpCircle} size={36} />}
          title="Help centre"
          detail="Answers to common questions"
          onPress={() => go('/support')}
        />
      </ListGroup>
      <ListGroup title="Your requests">
        {support.isPending ? (
          <SkeletonList rows={2} />
        ) : (support.data ?? []).length === 0 ? (
          <Row title="No requests yet" detail="Messages you send us show here." chevron={false} />
        ) : (
          support.data!.map((r) => (
            <Row
              key={r.id}
              left={<IconCircle Icon={kindIcon[r.kind]} size={36} />}
              title={r.subject}
              detail={`${r.reference} · ${relativeTime(r.messages[r.messages.length - 1]?.at ?? r.createdAt)}`}
              right={<Pill {...statusPill[r.status]} />}
              onPress={() => go(`/health/support/${r.id}`)}
            />
          ))
        )}
      </ListGroup>
    </DetailScreen>
  );
}

const topics: Record<SupportRequest['kind'], string[]> = {
  question: ['My request', 'My offer or agreement', 'My account', 'Something else'],
  payment_issue: [
    'Money left my account but shows failed',
    'I was charged twice',
    'My transfer is not showing',
    'Something else',
  ],
  assistance: [],
};

/** H11-b New request · H11-c sent */
export function NewSupportScreen() {
  const params = useLocalSearchParams<{
    kind?: SupportRequest['kind'];
    app?: string;
    payment?: string;
  }>();
  const kind: SupportRequest['kind'] =
    params.kind === 'payment_issue' ? 'payment_issue' : 'question';
  const qc = useQueryClient();
  const [topic, setTopic] = useState<string | null>(null);
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () =>
      api.health.contactSupport({
        subject: topic!,
        kind,
        text: [
          text.trim(),
          params.app && `Request: ${params.app}`,
          params.payment && `Payment: ${params.payment}`,
        ]
          .filter(Boolean)
          .join('\n'),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: hk.support }),
  });
  if (send.isSuccess)
    return (
      <DetailScreen
        footer={
          <Button
            label="Done"
            onPress={() => router.replace(`/health/support/${send.data.id}` as never)}
          />
        }
      >
        <Outcome
          Icon={MessageSquare}
          tone="success"
          title="Message sent"
          body={`Your reference is ${send.data.reference}. We usually reply within a working day.`}
        />
      </DetailScreen>
    );
  return (
    <DetailScreen
      title={kind === 'payment_issue' ? 'Payment problem' : 'Contact us'}
      onBack={back}
      footer={
        <Button
          label="Send"
          disabled={!topic || text.trim().length < 5}
          loading={send.isPending}
          onPress={() => send.mutate()}
        />
      }
    >
      <ListGroup title="What is it about?">
        {topics[kind].map((s) => (
          <RadioOption key={s} title={s} selected={topic === s} onPress={() => setTopic(s)} />
        ))}
      </ListGroup>
      {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
      <TextField
        label="Tell us more"
        multiline
        value={text}
        onChangeText={setText}
        helper="Don't include your PIN or card number."
      />
    </DetailScreen>
  );
}

/** H11-d Payment assistance (hardship) */
export function AssistanceScreen() {
  const qc = useQueryClient();
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () =>
      api.health.contactSupport({
        subject: `Payment assistance: ${reason}`,
        kind: 'assistance',
        text: text.trim() || reason!,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: hk.support }),
  });
  if (send.isSuccess)
    return (
      <DetailScreen
        footer={<Button label="Back to home" onPress={() => router.replace('/health' as never)} />}
      >
        <Outcome
          Icon={HandHeart}
          tone="success"
          title="We've got your message"
          body="Someone will contact you within a working day to talk about options. Your plan stays as it is until then."
        />
      </DetailScreen>
    );
  return (
    <DetailScreen
      title="Help with payments"
      onBack={back}
      footer={
        <Button
          label="Ask for help"
          disabled={!reason}
          loading={send.isPending}
          onPress={() => send.mutate()}
        />
      }
    >
      <Text variant="heading2">Tell us early and we can help</Text>
      <Text color="textSecondary">
        We may be able to move a date or change your plan. Asking does not affect your current plan.
      </Text>
      <ListGroup>
        {[
          'My income has dropped',
          'An unexpected cost came up',
          'I need to change my payment date',
          'Something else',
        ].map((s) => (
          <RadioOption key={s} title={s} selected={reason === s} onPress={() => setReason(s)} />
        ))}
      </ListGroup>
      {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
      <TextField label="Anything else (optional)" multiline value={text} onChangeText={setText} />
    </DetailScreen>
  );
}

/** H11-e Request thread */
export function SupportDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const support = useSupport();
  const r = support.data?.find((x) => x.id === id);
  if (!r)
    return (
      <DetailScreen title="Request" onBack={back}>
        {support.isPending ? (
          <SkeletonList rows={2} />
        ) : (
          <EmptyState Icon={LifeBuoy} title="Request not found" body="It may have been closed." />
        )}
      </DetailScreen>
    );
  return (
    <DetailScreen title={r.reference} onBack={back}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="heading3" style={{ flex: 1 }}>
          {r.subject}
        </Text>
        <Pill {...statusPill[r.status]} />
      </View>
      {r.messages.map((m, i) => (
        <Card
          key={i}
          style={{
            gap: 4,
            alignSelf: m.from === 'you' ? 'flex-end' : 'flex-start',
            maxWidth: '88%',
          }}
        >
          <Text variant="small" color="textMuted">
            {`${m.from === 'you' ? 'You' : 'TrustLayer'} · ${relativeTime(m.at)}`}
          </Text>
          <Text>{m.text}</Text>
        </Card>
      ))}
      {r.status === 'open' && <Banner tone="info">We usually reply within a working day.</Banner>}
    </DetailScreen>
  );
}

/** H13 Notifications · H13-a empty */
export function NotificationsScreen() {
  const qc = useQueryClient();
  const notices = useNotices();
  const read = useMutation({
    mutationFn: api.health.readNotices,
    onSuccess: () => qc.invalidateQueries({ queryKey: hk.notices }),
  });
  const unread = (notices.data ?? []).some((n) => n.unread);
  useEffect(() => {
    if (unread && !read.isPending && !read.isSuccess) {
      const t = setTimeout(() => read.mutate(), 1500);
      return () => clearTimeout(t);
    }
  }, [unread, read]);
  return (
    <DetailScreen title="Notifications" onBack={back}>
      {notices.isPending ? (
        <SkeletonList rows={3} />
      ) : (notices.data ?? []).length === 0 ? (
        <EmptyState
          Icon={Bell}
          title="You're all caught up"
          body="Updates about your requests and payments show here."
        />
      ) : (
        <ListGroup>
          {notices.data!.map((n) => (
            <Row
              key={n.id}
              left={<IconCircle Icon={Bell} size={36} />}
              title={n.title}
              detail={`${n.body} · ${relativeTime(n.createdAt)}`}
              right={n.unread ? <Pill label="New" tone="info" /> : undefined}
              onPress={
                n.applicationId ? () => go(`/health/applications/${n.applicationId}`) : undefined
              }
              chevron={!!n.applicationId}
            />
          ))}
        </ListGroup>
      )}
    </DetailScreen>
  );
}
