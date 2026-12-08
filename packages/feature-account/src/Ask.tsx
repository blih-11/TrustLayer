import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowUp,
  FileText,
  Headset,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Upload,
  X,
} from 'lucide-react-native';
import type { AskAnswer, Space } from '@trustlayer/types';
import { api, ApiRequestError, initialSpace } from '@trustlayer/mobile-core';
import {
  Banner,
  Button,
  Card,
  IconCircle,
  Pill,
  Text,
  fontFor,
  useTheme,
} from '@trustlayer/ui-native';

type Msg =
  | { role: 'user'; text: string }
  | { role: 'ai'; answer: AskAnswer }
  | { role: 'offline'; text: string };

const suggestions: Record<Space, string[]> = {
  credit: [
    'Why is my income rated Medium?',
    'What does data freshness mean?',
    'Which documents did you read?',
    'How do I request a review?',
  ],
  health: [
    'How much will I repay each month?',
    'When is my next payment due?',
    'What happens if I pay late?',
    'Who can see my medical details?',
  ],
};

/** CJ1–CJ7 / HL1–HL7 TrustLayer Ask: answers about the user's own data, never decisions or advice. */
export function AskScreen() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ space?: Space }>();
  const space: Space = params.space ?? initialSpace;
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ScrollViewInstance>(null);

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText('');
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setBusy(true);
    try {
      const answer = await api.ask(question, space);
      setMessages((m) => [...m, { role: 'ai', answer }]);
    } catch (e) {
      const offline = !(e instanceof ApiRequestError);
      setMessages((m) => [
        ...m,
        {
          role: 'offline',
          text: offline
            ? 'You are offline. Your question is saved and will send when you reconnect.'
            : 'Ask is not available right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setBusy(false);
      setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.color.backgroundPrimary }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 20,
          paddingBottom: 12,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          borderBottomWidth: 1,
          borderBottomColor: t.color.borderSubtle,
        }}
      >
        <IconCircle Icon={Sparkles} size={36} />
        <View style={{ flex: 1 }}>
          <Text weight="600">TrustLayer Ask</Text>
          <Text variant="small" color="textMuted">
            AI assistant · your shared data only
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => router.back()}
          hitSlop={10}
        >
          <X color={t.color.textPrimary} size={22} />
        </Pressable>
      </View>

      <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, gap: 14 }}>
        {messages.length === 0 && (
          <View style={{ gap: 12 }}>
            <IconCircle Icon={Sparkles} size={48} />
            <Text variant="heading2">Ask TrustLayer</Text>
            <Text color="textSecondary">
              {space === 'credit'
                ? 'Ask about your income rating, your documents or how TrustLayer works. Answers use only the data you have shared.'
                : 'Ask about your application, your payment plan or how TrustLayer works. Answers use only your own records.'}
            </Text>
            <Banner tone="info">
              TrustLayer Ask explains your own data and results. It cannot approve loans or give
              financial advice.
            </Banner>
            <Text variant="caption" color="textMuted" uppercase>
              Try asking
            </Text>
            <View style={{ gap: 8 }}>
              {suggestions[space].map((s) => (
                <Chip key={s} label={s} onPress={() => send(s)} />
              ))}
            </View>
            <Text variant="small" color="textMuted">
              You can change what Ask reads in Profile, under Consent.
            </Text>
          </View>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <View
              key={i}
              style={{
                alignSelf: 'flex-end',
                maxWidth: '85%',
                padding: 12,
                borderRadius: 16,
                borderBottomRightRadius: 4,
                backgroundColor: t.color.brandAccent,
              }}
            >
              <Text style={{ color: '#fff' }}>{m.text}</Text>
            </View>
          ) : m.role === 'offline' ? (
            <Banner key={i} tone="warning">
              {m.text}
            </Banner>
          ) : (
            <Answer key={i} a={m.answer} onFollowUp={send} />
          ),
        )}
        {busy && (
          <Text variant="small" color="textMuted">
            TrustLayer Ask is thinking…
          </Text>
        )}
      </ScrollView>

      <View
        style={{
          padding: 12,
          paddingBottom: insets.bottom + 12,
          borderTopWidth: 1,
          borderTopColor: t.color.borderSubtle,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingLeft: 16,
            paddingRight: 6,
            paddingVertical: 6,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: t.color.borderDefault,
            backgroundColor: t.color.surfacePrimary,
          }}
        >
          <TextInput
            accessibilityLabel="Ask TrustLayer"
            placeholder="Ask TrustLayer…"
            placeholderTextColor={t.color.textDisabled}
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => send(text)}
            returnKeyType="send"
            style={[
              {
                flex: 1,
                fontFamily: fontFor('Inter', '400'),
                fontSize: 15,
                color: t.color.textPrimary,
                paddingVertical: 8,
              },
              Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null,
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            disabled={!text.trim() || busy}
            onPress={() => send(text)}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: text.trim() ? t.color.brandAccent : t.color.surfaceDisabled,
            }}
          >
            <ArrowUp color="#fff" size={18} />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: t.color.borderDefault,
        backgroundColor: t.color.surfacePrimary,
      }}
    >
      <Sparkles color={t.color.brandAccent} size={14} />
      <Text variant="small">{label}</Text>
    </Pressable>
  );
}

function Answer({ a, onFollowUp }: { a: AskAnswer; onFollowUp: (q: string) => void }) {
  const t = useTheme();
  const [vote, setVote] = useState<'up' | 'down' | null>(null);
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Sparkles color={t.color.brandAccent} size={14} />
        <Text variant="small" weight="600">
          TrustLayer Ask
        </Text>
        <Pill label="AI-generated" tone="info" />
      </View>
      {a.kind === 'out_of_scope' && (
        <Banner tone="warning">
          I can't make or predict a lending decision. The lender reviews your application and
          decides.
        </Banner>
      )}
      <Card style={{ gap: 8 }}>
        <Text>{a.text}</Text>
        {a.sources.length > 0 && (
          <>
            <Text variant="caption" color="textMuted" uppercase>
              Sources used
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {a.sources.map((s) => (
                <View
                  key={s}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 8,
                    backgroundColor: t.color.backgroundSecondary,
                  }}
                >
                  <FileText size={12} color={t.color.textMuted} />
                  <Text variant="small" color="textSecondary">
                    {s}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}
      </Card>
      {a.kind === 'needs_data' && (
        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <IconCircle Icon={Upload} size={34} />
            <View style={{ flex: 1 }}>
              <Text weight="600">Add your latest bank statement</Text>
              <Text variant="small" color="textMuted">
                The answer above may change once newer data is included.
              </Text>
            </View>
          </View>
          <Button
            variant="outline"
            fullWidth={false}
            label="Upload statement"
            onPress={() => router.push('/credit/upload?type=bank_statement')}
          />
        </Card>
      )}
      {a.kind === 'handoff' && (
        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <IconCircle Icon={Headset} size={34} />
            <View style={{ flex: 1 }}>
              <Text weight="600">Talk to a TrustLayer specialist</Text>
              <Text variant="small" color="textMuted">
                A person will read this conversation and reply. Typical reply time: 1 business day.
              </Text>
            </View>
          </View>
          <Button
            variant="primary"
            fullWidth={false}
            label="Message support"
            onPress={() => router.push('/support')}
          />
        </Card>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable accessibilityLabel="Helpful" onPress={() => setVote('up')}>
          <ThumbsUp size={16} color={vote === 'up' ? t.color.brandAccent : t.color.textMuted} />
        </Pressable>
        <Pressable accessibilityLabel="Not helpful" onPress={() => setVote('down')}>
          <ThumbsDown
            size={16}
            color={vote === 'down' ? t.color.statusDanger : t.color.textMuted}
          />
        </Pressable>
        <Text variant="small" color="textMuted">
          AI-generated · Not advice
        </Text>
      </View>
      {a.followUps.length > 0 && (
        <View style={{ gap: 6 }}>
          {a.followUps.map((f) => (
            <Chip key={f} label={f} onPress={() => onFollowUp(f)} />
          ))}
        </View>
      )}
    </View>
  );
}
