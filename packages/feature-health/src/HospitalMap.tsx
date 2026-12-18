import { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronLeft,
  List,
  LocateFixed,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react-native';
import type { Hospital } from '@trustlayer/types';
import { api, art, useQuery } from '@trustlayer/mobile-core';
import { palette } from '@trustlayer/tokens';
import { Text, useTheme } from '@trustlayer/ui-native';
import { hospitalPhoto } from './Hospitals';

/** Where each Lagos area sits on the Figma AI map (fractions of the map's width and height). */
const areaSpots: Record<string, { x: number; y: number }> = {
  'Lagos Island': { x: 0.56, y: 0.27 },
  Obalende: { x: 0.24, y: 0.34 },
  Ikoyi: { x: 0.6, y: 0.47 },
  'Victoria Island': { x: 0.26, y: 0.58 },
  Lekki: { x: 0.82, y: 0.62 },
};
const you = { x: 0.88, y: 0.4 };
const types = ['All', 'General', 'Maternity', 'Scans', 'Dental'] as const;
const typeMatch: Record<(typeof types)[number], (h: Hospital) => boolean> = {
  All: () => true,
  General: (h) => h.category === 'General hospital' || h.services.includes('General practice'),
  Maternity: (h) => h.services.includes('Maternity'),
  Scans: (h) => h.services.includes('Diagnostics') || h.services.includes('Scans'),
  Dental: (h) => h.services.includes('Dental'),
};

/** HS12 Map view: hospitals grouped by area on a street map, with a swipeable card for each one. */
export function HospitalMapScreen() {
  const t = useTheme();
  const dark = t.scheme === 'dark';
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [type, setType] = useState<(typeof types)[number]>('All');
  const [area, setArea] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const all = useQuery({
    queryKey: ['health', 'hospitals', '', false],
    queryFn: () => api.health.hospitals('', false),
  });
  const lagos = (all.data ?? []).filter((h) => h.city === 'Lagos' && typeMatch[type](h));
  const groups = useMemo(() => {
    const m = new Map<string, Hospital[]>();
    for (const h of lagos) if (areaSpots[h.area]) m.set(h.area, [...(m.get(h.area) ?? []), h]);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [lagos]);
  const active = area && groups.some(([a]) => a === area) ? area : (groups[0]?.[0] ?? null);
  const cards = groups.find(([a]) => a === active)?.[1] ?? [];

  const surface = dark ? '#172235' : '#ffffff';
  const ink = dark ? '#F3F6FA' : palette.navy[800];
  const sub = dark ? '#9AA6B8' : '#5B6779';
  const strong = dark ? palette.teal[400] : palette.navy[800];
  const strongInk = dark ? palette.navy[800] : '#ffffff';
  const lift = {
    shadowColor: '#0F1C36',
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  };
  const cardW = width - 48;

  return (
    <View style={{ flex: 1, backgroundColor: dark ? '#121B2B' : '#ECEEF0' }}>
      <Image
        source={dark ? art.map.dark : art.map.light}
        style={{ position: 'absolute', width, height }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />

      {groups.map(([a, list]) => {
        const spot = areaSpots[a]!;
        const hot = a === active;
        const d = hot ? 190 : 110 + list.length * 12;
        const cx = spot.x * width;
        const cy = spot.y * height;
        return (
          <Pressable
            key={a}
            accessibilityRole="button"
            accessibilityLabel={`${a}, ${list.length} ${list.length === 1 ? 'hospital' : 'hospitals'}`}
            onPress={() => {
              setArea(a);
              setIndex(0);
            }}
            style={{
              position: 'absolute',
              left: cx - d / 2,
              top: cy - d / 2,
              width: d,
              height: d,
              borderRadius: d / 2,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: hot
                ? 'rgba(47,201,183,0.16)'
                : dark
                  ? 'rgba(26,37,57,0.6)'
                  : 'rgba(255,255,255,0.62)',
              borderWidth: hot ? 1.5 : 1,
              borderColor: hot
                ? 'rgba(11,122,109,0.55)'
                : dark
                  ? 'rgba(58,74,99,0.9)'
                  : 'rgba(255,255,255,0.95)',
            }}
          >
            {hot && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  width: d * 0.62,
                  height: d * 0.62,
                  borderRadius: d,
                  backgroundColor: 'rgba(47,201,183,0.28)',
                }}
              />
            )}
            <View
              style={{
                position: 'absolute',
                top: d / 2 - (hot ? 66 : 54),
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 16,
                backgroundColor: surface,
                ...lift,
              }}
            >
              <Text weight={hot ? '600' : '500'} style={{ color: ink, fontSize: hot ? 13 : 11 }}>
                {hot
                  ? `${a} · ${list.length} ${list.length === 1 ? 'hospital' : 'hospitals'}`
                  : `${a} · ${list.length}`}
              </Text>
            </View>
            <View
              style={{
                width: hot ? 40 : 32,
                height: hot ? 40 : 32,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: hot ? palette.teal[700] : strong,
                borderWidth: 2,
                borderColor: '#ffffff',
                ...lift,
              }}
            >
              <Text
                weight="700"
                style={{ color: hot ? '#ffffff' : strongInk, fontSize: hot ? 14 : 12 }}
              >
                {String(list.length)}
              </Text>
            </View>
          </Pressable>
        );
      })}

      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: you.x * width - 22,
          top: you.y * height - 22,
          width: 44,
          height: 44,
          borderRadius: 22,
          backgroundColor: 'rgba(47,107,255,0.16)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: '#2F6BFF',
            borderWidth: 3,
            borderColor: '#ffffff',
          }}
        />
      </View>

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          paddingTop: insets.top + 8,
          gap: 12,
        }}
      >
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 24 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: surface,
              alignItems: 'center',
              justifyContent: 'center',
              ...lift,
            }}
          >
            <ChevronLeft size={20} color={ink} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Search hospitals"
            onPress={() => router.back()}
            style={{
              flex: 1,
              height: 44,
              borderRadius: 22,
              backgroundColor: surface,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 14,
              ...lift,
            }}
          >
            <Search size={18} color={sub} />
            <Text weight="600" style={{ color: ink, fontSize: 14 }}>
              Lagos
            </Text>
            <Text style={{ color: sub, fontSize: 13 }}>{`· ${lagos.length} hospitals`}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filters"
            onPress={() => router.back()}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: surface,
              alignItems: 'center',
              justifyContent: 'center',
              ...lift,
            }}
          >
            <SlidersHorizontal size={20} color={ink} />
          </Pressable>
        </View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={types as unknown as string[]}
          keyExtractor={(x) => x}
          contentContainerStyle={{ paddingHorizontal: 24, gap: 8, paddingBottom: 8 }}
          renderItem={({ item }) => {
            const on = item === type;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  setType(item as (typeof types)[number]);
                  setArea(null);
                  setIndex(0);
                }}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 18,
                  backgroundColor: on ? strong : surface,
                  ...lift,
                }}
              >
                <Text weight="600" style={{ color: on ? strongInk : ink, fontSize: 12 }}>
                  {item}
                </Text>
              </Pressable>
            );
          }}
        />
        <View style={{ alignItems: 'flex-end', paddingHorizontal: 24, marginTop: -4 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: surface,
              alignItems: 'center',
              justifyContent: 'center',
              ...lift,
            }}
          >
            <LocateFixed size={20} color={ink} />
          </View>
        </View>
      </View>

      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 16, gap: 12 }}
      >
        {cards.length > 0 ? (
          <FlatList
            key={`${active}-${type}`}
            horizontal
            pagingEnabled={false}
            snapToInterval={cardW + 12}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            data={cards}
            keyExtractor={(h) => h.id}
            contentContainerStyle={{ paddingHorizontal: 24, gap: 12 }}
            onMomentumScrollEnd={(e) =>
              setIndex(Math.round(e.nativeEvent.contentOffset.x / (cardW + 12)))
            }
            renderItem={({ item: h }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: '/health/hospitals/[id]', params: { id: h.id } })
                }
                style={{
                  width: cardW,
                  flexDirection: 'row',
                  gap: 12,
                  padding: 10,
                  paddingRight: 14,
                  borderRadius: 24,
                  backgroundColor: surface,
                  ...lift,
                  shadowOpacity: 0.16,
                  shadowRadius: 24,
                }}
              >
                <Image
                  source={hospitalPhoto(h.id)}
                  style={{ width: 100, height: 108, borderRadius: 16 }}
                  resizeMode="cover"
                />
                <View style={{ flex: 1, gap: 4, justifyContent: 'center' }}>
                  <View
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        paddingHorizontal: 7,
                        paddingVertical: 3,
                        borderRadius: 10,
                        backgroundColor: dark ? '#14332A' : '#E8F6EE',
                      }}
                    >
                      <ShieldCheck size={11} color={dark ? '#5FD39A' : '#14733F'} />
                      <Text
                        weight="600"
                        style={{ fontSize: 10, color: dark ? '#5FD39A' : '#14733F' }}
                      >
                        Participating
                      </Text>
                    </View>
                    <Text
                      weight="600"
                      style={{ fontSize: 10, color: dark ? palette.teal[400] : palette.teal[700] }}
                    >
                      {h.hours}
                    </Text>
                  </View>
                  <Text weight="600" numberOfLines={1} style={{ color: ink, fontSize: 16 }}>
                    {h.name}
                  </Text>
                  <Text numberOfLines={1} style={{ color: sub, fontSize: 11 }}>
                    {`${h.category} · ${h.area}, ${h.city}`}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, paddingTop: 4 }}>
                    {[
                      h.distanceKm !== null ? `${h.distanceKm} km` : null,
                      `${h.branches.length} ${h.branches.length === 1 ? 'branch' : 'branches'}`,
                      h.services[0],
                    ]
                      .filter(Boolean)
                      .map((f) => (
                        <View
                          key={f}
                          style={{
                            paddingHorizontal: 8,
                            paddingVertical: 3,
                            borderRadius: 10,
                            borderWidth: 1,
                            borderColor: dark ? '#2A3547' : '#E4E9ED',
                          }}
                        >
                          <Text weight="500" style={{ fontSize: 10, color: sub }}>
                            {f}
                          </Text>
                        </View>
                      ))}
                  </View>
                </View>
              </Pressable>
            )}
          />
        ) : (
          <View
            style={{
              marginHorizontal: 24,
              padding: 16,
              borderRadius: 24,
              backgroundColor: surface,
              ...lift,
            }}
          >
            <Text weight="600" style={{ color: ink }}>
              No hospitals of this type nearby
            </Text>
            <Text style={{ color: sub, fontSize: 12 }}>
              Try another type, or search a different area.
            </Text>
          </View>
        )}
        {cards.length > 1 && (
          <View style={{ flexDirection: 'row', gap: 5, alignSelf: 'center' }}>
            {cards.map((h, k) => (
              <View
                key={h.id}
                style={{
                  width: k === index ? 16 : 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor:
                    k === index
                      ? dark
                        ? palette.teal[400]
                        : palette.teal[700]
                      : 'rgba(138,148,166,0.6)',
                }}
              />
            ))}
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{
            alignSelf: 'center',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            height: 44,
            paddingLeft: 18,
            paddingRight: 20,
            borderRadius: 22,
            backgroundColor: strong,
            ...lift,
            shadowOpacity: 0.2,
          }}
        >
          <List size={18} color={strongInk} />
          <Text weight="600" style={{ color: strongInk, fontSize: 14 }}>
            Show list
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
