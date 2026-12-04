import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { Text } from './Text';
import { useTheme } from './theme';

/** Vertical bars by month. Two series render side by side (money in / out). */
export function BarChart({
  data,
  height = 90,
  colors,
}: {
  data: Array<{ label: string; values: number[] }>;
  height?: number;
  colors?: string[];
}) {
  const t = useTheme();
  const palette = colors ?? [t.color.chart1, t.color.statusDanger];
  const max = Math.max(1, ...data.flatMap((d) => d.values));
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        gap: 6,
      }}
      accessibilityRole="image"
      accessibilityLabel={data.map((d) => `${d.label} ${d.values.join(' and ')}`).join(', ')}
    >
      {data.map((d) => (
        <View key={d.label} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
          <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
            {d.values.map((v, i) => (
              <View
                key={i}
                style={{
                  width: d.values.length > 1 ? 10 : 14,
                  height: Math.max(4, (v / max) * height),
                  borderRadius: 4,
                  backgroundColor: palette[i % palette.length],
                }}
              />
            ))}
          </View>
          <Text variant="caption" color="textMuted" style={{ letterSpacing: 0 }}>
            {d.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Donut of shares (spending categories). */
export function Donut({
  data,
  size = 120,
}: {
  data: Array<{ label: string; value: number; color: string }>;
  size?: number;
}) {
  const t = useTheme();
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = size / 2 - 12;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Svg width={size} height={size} accessibilityElementsHidden>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={t.color.borderSubtle}
            strokeWidth={18}
            fill="none"
          />
          {data.map((d) => {
            const len = (d.value / total) * c;
            const el = (
              <Circle
                key={d.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={d.color}
                strokeWidth={18}
                fill="none"
                strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                strokeDashoffset={-offset}
              />
            );
            offset += len;
            return el;
          })}
        </G>
      </Svg>
      <View style={{ flex: 1, gap: 6 }}>
        {data.map((d) => (
          <View key={d.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: d.color }} />
            <Text variant="small" color="textSecondary" style={{ flex: 1 }}>
              {d.label}
            </Text>
            <Text variant="small" weight="600">
              {Math.round((d.value / total) * 100)}%
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Thin progress bar (share of income, category spend). */
export function ProgressBar({
  value,
  color,
  height = 6,
}: {
  value: number;
  color?: string;
  height?: number;
}) {
  const t = useTheme();
  return (
    <View
      style={{
        height,
        borderRadius: height / 2,
        backgroundColor: t.color.borderSubtle,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(1, value)) * 100}%`,
          height,
          borderRadius: height / 2,
          backgroundColor: color ?? t.color.brandAccent,
        }}
      />
    </View>
  );
}

/** A bar split into coloured parts (where income came from). */
export function StackedBar({ parts }: { parts: Array<{ value: number; color: string }> }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 2 }}>
      {parts.map((p, i) => (
        <View key={i} style={{ flex: p.value / total, backgroundColor: p.color }} />
      ))}
    </View>
  );
}
