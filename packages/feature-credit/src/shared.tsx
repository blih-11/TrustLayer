import type { ComponentType } from 'react';
import { Pressable, View } from 'react-native';
import {
  Building2,
  ChevronRight,
  FileText,
  Landmark,
  Link2,
  Smartphone,
} from 'lucide-react-native';
import type { ConnectionStatus, Finding, SourceKind } from '@trustlayer/types';
import { Card, Pill, Text, useTheme, type Tone } from '@trustlayer/ui-native';

type IconType = ComponentType<{ color: string; size: number }>;

export const sourceIcon: Record<SourceKind, IconType> = {
  bank: Landmark,
  mobile_money: Link2,
  credit_bureau: Building2,
  documents: FileText,
};
export const providerIcon = (kind: 'bank' | 'mobile_money') =>
  kind === 'bank' ? Landmark : Smartphone;

export const statusPill: Record<ConnectionStatus, { label: string; tone: Tone }> = {
  fresh: { label: 'Fresh', tone: 'success' },
  older: { label: 'Older', tone: 'warning' },
  reconnect: { label: 'Fix', tone: 'warning' },
  not_connected: { label: 'Connect', tone: 'neutral' },
};

/** Label for each finding: verified fact or AI inference. */
export function BasisPill({ basis }: { basis: Finding['basis'] }) {
  return basis === 'verified_fact' ? (
    <Pill label="Verified fact" tone="success" />
  ) : (
    <Pill label="AI inference" tone="info" />
  );
}

/** "What the AI sees" note with a link to the evidence (C4-2 … C4-5). */
export function AiNote({ finding, onEvidence }: { finding: Finding; onEvidence?: () => void }) {
  const t = useTheme();
  return (
    <Card
      style={{
        gap: 8,
        backgroundColor: t.color.brandAccentSubtle,
        borderColor: t.color.brandAccent + '30',
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="caption" color="brandAccent" uppercase weight="600">
          {finding.title}
        </Text>
        <BasisPill basis={finding.basis} />
      </View>
      <Text variant="small" color="textSecondary">
        {finding.body}
      </Text>
      {onEvidence && (
        <Pressable onPress={onEvidence} accessibilityRole="link">
          <Text variant="small" weight="600" color="brandAccent">
            See the evidence ›
          </Text>
        </Pressable>
      )}
    </Card>
  );
}

/** Big number card at the top of each breakdown (label, pill, amount, sub-line). */
export function StatCard({
  label,
  pill,
  pillTone = 'success',
  value,
  sub,
  children,
}: {
  label: string;
  pill?: string;
  pillTone?: Tone;
  value: string;
  sub?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="small" color="textSecondary">
          {label}
        </Text>
        {pill && <Pill label={pill} tone={pillTone} />}
      </View>
      <Text variant="heading1">{value}</Text>
      {sub && (
        <Text variant="small" color="textMuted">
          {sub}
        </Text>
      )}
      {children}
    </Card>
  );
}

/** Coloured dot for a line in a legend or list. */
export function Dot({ color }: { color: string }) {
  return <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />;
}

export const chartColors = (t: ReturnType<typeof useTheme>) => [
  t.color.chart1,
  t.color.chart3,
  t.color.statusDanger,
  t.color.chart4,
  '#9b8afb',
  t.color.chart5,
];

/** Verified · Likely · Unknown (financial neutrality labels), plus Missing for gaps. */
export function EvidenceBadge({
  status,
  label,
}: {
  status: 'verified' | 'likely' | 'unknown' | 'missing';
  label?: string;
}) {
  const tone: Tone =
    status === 'verified' ? 'success' : status === 'likely' ? 'warning' : 'neutral';
  const text =
    label ??
    { verified: 'Verified', likely: 'Likely', unknown: 'Unknown', missing: 'Missing' }[status];
  return <Pill label={text} tone={tone} />;
}

/** Amber row that leads to the payments waiting for an answer. */
export function AttentionRow({ title, onPress }: { title: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 20,
        backgroundColor: t.color.statusWarningBg,
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.color.chart4 }} />
      <Text weight="600" style={{ flex: 1, color: t.color.statusWarning }}>
        {title}
      </Text>
      <ChevronRight color={t.color.statusWarning} size={16} />
    </Pressable>
  );
}
