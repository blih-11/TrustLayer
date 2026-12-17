import { useRef, useState } from 'react';
import { FlatList, Image, Pressable, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Space } from '@trustlayer/types';
import { art, artBackground, useAuthFlow } from '@trustlayer/mobile-core';
import { Button, Text, useTheme } from '@trustlayer/ui-native';

const slides: Record<Space, Array<{ title: string; body: string }>> = {
  credit: [
    {
      title: 'Your money story counts',
      body: 'Daily sales, transfers and side income all build your financial identity, even without a credit history.',
    },
    {
      title: 'Bring in every way you earn',
      body: 'Link up to five bank accounts, or add statements, spreadsheets and your own records.',
    },
    {
      title: 'Understand your money first',
      body: 'See your income, spending and cash flow in plain words, then the reasons behind your score.',
    },
    {
      title: 'You decide who sees it',
      body: 'Nothing is shared without your permission, and you can take it back at any time.',
    },
  ],
  health: [
    {
      title: 'Treatment first, payment planned',
      body: 'Get the care you need now and spread the hospital bill over time.',
    },
    {
      title: 'Know exactly what you will pay',
      body: 'See the deposit, each repayment and every date before you agree to anything.',
    },
    {
      title: 'Pay your way',
      body: 'Pay your deposit and repayments from your TrustLayer wallet, a linked bank account or a card.',
    },
    {
      title: 'Your health stays private',
      body: 'Medical details are never used to judge your credit, and you choose what is shared.',
    },
  ],
};

/**
 * CA2–CA5 / HA2–HA5 (and the dark variants): four illustrated intro slides for the space this
 * build opens first. Artwork on top, a rounded card with dots, title and body below.
 */
export function IntroScreen({ space }: { space: Space }) {
  const t = useTheme();
  const dark = t.scheme === 'dark';
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const list = useRef<FlatList>(null);
  const [index, setIndex] = useState(0);
  const items = slides[space];
  const images = space === 'credit' ? art.creditIntro : art.healthIntro;
  const last = index === items.length - 1;
  // Artwork is 3:4. Keep enough room under it for the card on short phones.
  const artHeight = Math.min((width * 4) / 3, height * 0.6);
  const footerHeight = (last ? 112 : 66) + insets.bottom + 16;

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
  const cardColor = dark ? t.color.surfaceSecondary : t.color.surfacePrimary;

  return (
    <View style={{ flex: 1, backgroundColor: dark ? t.color.surfacePrimary : artBackground }}>
      <FlatList
        ref={list}
        data={items}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(i) => i.title}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => (
          <View style={{ width, height }}>
            {dark ? (
              // Dark mode: the artwork sits on a rounded mint panel so every slide matches.
              <View style={{ paddingTop: insets.top + 36, paddingHorizontal: 16 }}>
                <Image
                  source={images[i]!}
                  resizeMode="cover"
                  accessibilityIgnoresInvertColors
                  style={{
                    width: width - 32,
                    height: artHeight - insets.top - 56,
                    borderRadius: 28,
                    backgroundColor: artBackground,
                  }}
                />
              </View>
            ) : (
              <Image
                source={images[i]!}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
                style={{ width, height: artHeight }}
              />
            )}
            <View
              style={{
                flex: 1,
                marginTop: dark ? 8 : -50,
                backgroundColor: cardColor,
                borderTopLeftRadius: 32,
                borderTopRightRadius: 32,
                paddingTop: 28,
                paddingHorizontal: 24,
                paddingBottom: footerHeight,
                alignItems: 'center',
                gap: 14,
                shadowColor: '#0a1327',
                shadowOpacity: dark ? 0.3 : 0.08,
                shadowRadius: 12,
                shadowOffset: { width: 0, height: -6 },
              }}
            >
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {items.map((_, d) => (
                  <View
                    key={d}
                    style={{
                      width: d === i ? 20 : 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor:
                        d === i ? t.color.chart1 : dark ? t.color.borderDefault : '#CFEBE7',
                    }}
                  />
                ))}
              </View>
              <Text variant="heading2" style={{ textAlign: 'center' }}>
                {item.title}
              </Text>
              <Text color="textSecondary" style={{ textAlign: 'center', maxWidth: 310 }}>
                {item.body}
              </Text>
            </View>
          </View>
        )}
      />

      {!last && (
        <Pressable
          onPress={() => go(items.length - 1)}
          hitSlop={12}
          accessibilityRole="button"
          style={{ position: 'absolute', top: insets.top + 12, right: 24 }}
        >
          <Text variant="small" weight="600" style={{ color: dark ? '#ffffff' : '#0A1327' }}>
            Skip
          </Text>
        </Pressable>
      )}

      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: 24,
          paddingTop: 8,
          paddingBottom: insets.bottom + 16,
          gap: 8,
          backgroundColor: cardColor,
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
          <Button variant="primary" label="Next" onPress={() => go(index + 1)} />
        )}
      </View>
    </View>
  );
}
