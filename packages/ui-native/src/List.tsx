import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Check, ChevronRight } from 'lucide-react-native';
import { Card } from './Card';
import { Text } from './Text';
import { useTheme } from './theme';

/** A card holding rows separated by hairlines. */
export function ListGroup({ children, title }: { children: ReactNode; title?: string }) {
  const t = useTheme();
  const items = Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      {title && (
        <Text variant="caption" color="textMuted" uppercase>
          {title}
        </Text>
      )}
      <Card style={{ paddingVertical: 4, paddingHorizontal: 16 }}>
        {items.map((child, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={{ height: 1, backgroundColor: t.color.borderSubtle }} />}
            {child}
          </Fragment>
        ))}
      </Card>
    </View>
  );
}

export function Row({
  title,
  detail,
  left,
  right,
  onPress,
  chevron,
  destructive,
}: {
  title: string;
  detail?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
}) {
  const t = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 }}>
      {left}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" weight="600" color={destructive ? 'statusDanger' : 'textPrimary'}>
          {title}
        </Text>
        {detail && (
          <Text variant="small" color="textMuted">
            {detail}
          </Text>
        )}
      </View>
      {right}
      {(chevron ?? Boolean(onPress)) && <ChevronRight color={t.color.textMuted} size={18} />}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

export function ToggleRow({
  title,
  detail,
  value,
  onChange,
  disabled,
}: {
  title: string;
  detail?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Row
      title={title}
      detail={detail}
      chevron={false}
      right={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Switch
            accessibilityLabel={title}
            value={value}
            onValueChange={onChange}
            disabled={disabled}
            trackColor={{ true: t.color.brandAccent, false: t.color.borderDefault }}
            thumbColor="#ffffff"
            {...({ activeThumbColor: '#ffffff' } as object)}
          />
          <Text variant="small" color="textMuted" style={{ width: 24 }}>
            {value ? 'On' : 'Off'}
          </Text>
        </View>
      }
    />
  );
}

export function KeyValue({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, gap: 10 }}>
      <View
        style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: t.color.brandAccent }}
      />
      <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant={mono ? 'identifier' : 'small'} weight={mono ? undefined : '600'}>
        {value}
      </Text>
    </View>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 6,
          marginTop: 1,
          borderWidth: 1.5,
          borderColor: checked ? t.color.brandAccent : t.color.borderDefault,
          backgroundColor: checked ? t.color.brandAccent : t.color.surfacePrimary,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked && <Check color="#ffffff" size={14} />}
      </View>
      <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}
