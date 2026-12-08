import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { illustrations, type IllustrationName } from './illustrations';

/** Illustrations exported from Figma. Scales to the width it is given, keeping its ratio. */
export function Illustration({ name, label }: { name: IllustrationName; label?: string }) {
  const xml = illustrations[name];
  const [, w, h] = /width="(\d+)" height="(\d+)"/.exec(xml) ?? [];
  return (
    <View
      style={{ width: '100%', aspectRatio: Number(w) / Number(h) }}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
    >
      <SvgXml xml={xml} width="100%" height="100%" />
    </View>
  );
}
