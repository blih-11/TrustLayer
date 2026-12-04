import type { ReactNode } from 'react';
import { View } from 'react-native';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react-native';
import { Text } from './Text';
import { useTheme } from './theme';

export type Tone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

export function useTone(tone: Tone) {
  const t = useTheme();
  return {
    info: { fg: t.color.statusInformation, bg: t.color.statusInformationBg },
    success: { fg: t.color.statusSuccess, bg: t.color.statusSuccessBg },
    warning: { fg: t.color.statusWarning, bg: t.color.statusWarningBg },
    danger: { fg: t.color.statusDanger, bg: t.color.statusDangerBg },
    neutral: { fg: t.color.statusNeutral, bg: t.color.statusNeutralBg },
  }[tone];
}

/** Inline message: error, warning, info or success. */
export function Banner({
  tone = 'info',
  title,
  children,
  action,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  const c = useTone(tone);
  const Icon = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: ShieldAlert,
    neutral: Info,
  }[tone];
  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: 'row',
        gap: 10,
        padding: 12,
        borderRadius: 12,
        backgroundColor: c.bg,
        borderWidth: 1,
        borderColor: c.fg + '33',
        alignItems: 'flex-start',
      }}
    >
      <Icon color={c.fg} size={18} />
      <View style={{ flex: 1, gap: 2 }}>
        {title && (
          <Text variant="small" weight="600" style={{ color: c.fg }}>
            {title}
          </Text>
        )}
        {typeof children === 'string' ? (
          <Text variant="small" style={{ color: c.fg }}>
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
      {action}
    </View>
  );
}
