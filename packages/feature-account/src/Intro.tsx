import { useRef, useState } from 'react';
import { FlatList, Pressable, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Space } from '@trustlayer/types';
import { Illustration, useAuthFlow, type IllustrationName } from '@trustlayer/mobile-core';
import { Button, Text, useTheme } from '@trustlayer/ui-native';

const slides: Record<Space, Array<{ art: IllustrationName; title: string; body: string }>> = {
  credit: [
    {
      art: 'verifiedIdentity',
      title: 'Your financial identity, in your hands',
      body: 'Connect what you choose and build a profile that works for you.',
    },
    {
      art: 'evidence',
      title: 'See the why behind every insight',
      body: 'Every finding shows its evidence, its source and how sure we are.',
    },
    {
      art: 'consent',
      title: 'You control who sees your data',
      body: 'Nothing is shared without your clear, specific permission.',
    },
  ],
  health: [
    {
      art: 'carePlan',
      title: 'Treatment first, payment planned',
      body: 'Get the care you need and spread the cost over time.',
    },
    {
      art: 'clearTerms',
      title: 'Know exactly what you will pay',
      body: 'Clear amounts, dates and terms before you agree to anything.',
    },
    {
      art: 'privateHealth',
      title: 'Your health information stays private',
      body: 'Medical details are never used to judge your credit.',
    },
  ],
};

/** CA2–CA4 / HA2–HA4: three intro slides for the space this build opens first. */
export function IntroScreen({ space }: { space: Space }) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const list = useRef<FlatList>(null);
  const [index, setIndex] = useState(0);
  const items = slides[space];
  const last = index === items.length - 1;

  const go = (i: number) => {
    list.current?.scrollToIndex({ index: i, animated: true });
    setIndex(i);
  };
  const start = (intent: 'signUp' | 'signIn') => {
    useAuthFlow.getState().start(intent, space);
    router.push(
      intent === 'signUp' ? '/start' : space === 'credit' ? '/auth/sign-in' : '/auth/contact',
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.color.surfacePrimary, paddingTop: insets.top }}>
      <View
        style={{
          height: 44,
          alignItems: 'flex-end',
          justifyContent: 'center',
          paddingHorizontal: 24,
        }}
      >
        {!last && (
          <Pressable onPress={() => go(items.length - 1)} hitSlop={10} accessibilityRole="button">
            <Text variant="small" weight="600" color="textMuted">
              Skip
            </Text>
          </Pressable>
        )}
      </View>
      <FlatList
        ref={list}
        data={items}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(i) => i.art}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item }) => (
          <View style={{ width, paddingHorizontal: 24, gap: 20, paddingTop: 16 }}>
            <Illustration name={item.art} />
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {items.map((_, i) => (
                <View
                  key={i}
                  style={{
                    width: i === index ? 22 : 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: i === index ? t.color.brandAccent : t.color.borderDefault,
                  }}
                />
              ))}
            </View>
            <Text variant="heading2">{item.title}</Text>
            <Text color="textSecondary">{item.body}</Text>
          </View>
        )}
      />
      <View
        style={{
          paddingHorizontal: 24,
          paddingTop: 16,
          paddingBottom: insets.bottom + 16,
          gap: 8,
          borderTopWidth: 1,
          borderTopColor: t.color.borderSubtle,
        }}
      >
        {last ? (
          <>
            <Button variant="primary" label="Get started" onPress={() => start('signUp')} />
            <Button
              variant="ghost"
              label="I already have an account"
              onPress={() => start('signIn')}
            />
          </>
        ) : (
          <>
            <Button variant="primary" label="Next" onPress={() => go(index + 1)} />
            <Button variant="ghost" label="Skip" onPress={() => go(items.length - 1)} />
          </>
        )}
      </View>
    </View>
  );
}
