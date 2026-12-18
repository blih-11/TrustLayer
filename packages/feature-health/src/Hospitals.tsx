import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Building2,
  Clock,
  LocateFixed,
  MapPin,
  ShieldCheck,
  Search,
  SlidersHorizontal,
  Stethoscope,
} from 'lucide-react-native';
import type { Hospital } from '@trustlayer/types';
import {
  api,
  art,
  errorMessage,
  useMutation,
  useQuery,
  useQueryClient,
} from '@trustlayer/mobile-core';
import { palette } from '@trustlayer/tokens';
import {
  Banner,
  Button,
  Card,
  ConfirmSheet,
  DetailScreen,
  EmptyState,
  IconCircle,
  ListGroup,
  Outcome,
  Pill,
  RadioOption,
  Row,
  SectionTitle,
  SkeletonList,
  Text,
  TextField,
  useTheme,
} from '@trustlayer/ui-native';
import { hk } from './hooks';

const back = () => router.back();
const categories = [
  'General hospital',
  'Clinic',
  'Specialist hospital',
  'Eye hospital',
  'Dental clinic',
];

/** Figma AI photo for a hospital (R04). Illustrative only: chosen from the id, not the real site. */
export function hospitalPhoto(id: string, offset = 0) {
  let n = 0;
  for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) % 997;
  return art.hospitals[(n + offset) % art.hospitals.length];
}

function HospitalPhoto({
  h,
  height = 112,
  radius = 14,
  badge,
}: {
  h: Hospital;
  height?: number;
  radius?: number;
  badge?: string;
}) {
  return (
    <View style={{ height, borderRadius: radius, overflow: 'hidden' }}>
      <Image
        source={hospitalPhoto(h.id)}
        style={{ width: '100%', height: '100%' }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      {badge && (
        <View
          style={{
            position: 'absolute',
            left: 8,
            bottom: 8,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
            backgroundColor: palette.teal[700],
          }}
        >
          <Text variant="small" weight="600" style={{ color: '#ffffff', fontSize: 11 }}>
            {badge}
          </Text>
        </View>
      )}
    </View>
  );
}

function Participating() {
  const t = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: t.color.statusSuccessBg,
      }}
    >
      <ShieldCheck size={11} color={t.color.statusSuccess} />
      <Text variant="small" weight="600" style={{ color: t.color.statusSuccess, fontSize: 10 }}>
        Participating
      </Text>
    </View>
  );
}

/** HS10 Find a hospital · HS11 photo grid · HS2 typing · HS3 results · HS4 no results · HS5 filters · HS6/HS7 near me */
export function FindHospitalScreen() {
  const t = useTheme();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [near, setNear] = useState(false);
  const [askNear, setAskNear] = useState(false);
  const [filters, setFilters] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(id);
  }, [q]);
  const results = useQuery({
    queryKey: ['health', 'hospitals', debounced, near],
    queryFn: () => api.health.hospitals(debounced, near),
  });
  const list = (results.data ?? []).filter((h) => !category || h.category === category);
  const searching = Boolean(debounced) || near || category;

  return (
    <DetailScreen
      title="Find a hospital"
      onBack={back}
      footer={
        list.some((h) => h.city === 'Lagos') ? (
          <Button
            label={`Show on map · ${list.filter((h) => h.city === 'Lagos').length}`}
            onPress={() => router.push('/health/hospitals/map')}
          />
        ) : undefined
      }
    >
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Search"
            placeholder="Hospital, city or treatment"
            value={q}
            onChangeText={setQ}
            trailing={<Search size={16} color={t.color.textMuted} />}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Filters"
          onPress={() => setFilters(true)}
          style={{
            height: 50,
            width: 50,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: t.color.borderDefault,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: t.color.surfacePrimary,
          }}
        >
          <SlidersHorizontal size={18} color={t.color.textPrimary} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button
          variant={near ? 'primary' : 'outline'}
          fullWidth={false}
          label="Near me"
          onPress={() => (near ? setNear(false) : setAskNear(true))}
        />
        {category && (
          <Button
            variant="secondary"
            fullWidth={false}
            label={`${category} ✕`}
            onPress={() => setCategory(null)}
          />
        )}
      </View>
      <Text variant="small" color="textMuted">
        Only hospitals that work with TrustLayer are listed.
      </Text>
      {results.isPending ? (
        <SkeletonList rows={3} />
      ) : list.length === 0 ? (
        <EmptyState
          Icon={Search}
          title="No hospitals found"
          body="Try another name or city, or ask your hospital to join TrustLayer."
        >
          <Button
            variant="outline"
            fullWidth={false}
            label="Ask your hospital to join"
            onPress={() => router.push('/health/hospitals/ask-to-join')}
          />
        </EmptyState>
      ) : searching ? (
        <>
          <SectionTitle>
            {near ? 'Near you' : `${list.length} ${list.length === 1 ? 'result' : 'results'}`}
          </SectionTitle>
          <ListGroup>
            {list.map((h) => (
              <Row
                key={h.id}
                left={
                  <View style={{ width: 52 }}>
                    <HospitalPhoto h={h} height={44} radius={10} />
                  </View>
                }
                title={h.name}
                detail={`${h.category} · ${h.area}, ${h.city}${h.distanceKm !== null && near ? ` · ${h.distanceKm} km` : ''}`}
                onPress={() =>
                  router.push({ pathname: '/health/hospitals/[id]', params: { id: h.id } })
                }
              />
            ))}
          </ListGroup>
        </>
      ) : (
        <>
          <SectionTitle>Participating hospitals</SectionTitle>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {list.map((h) => (
              <Pressable
                key={h.id}
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: '/health/hospitals/[id]', params: { id: h.id } })
                }
                style={{ width: '47%' }}
              >
                <Card style={{ padding: 8, gap: 6 }}>
                  <HospitalPhoto
                    h={h}
                    badge={h.distanceKm !== null ? `${h.distanceKm} km` : undefined}
                  />
                  <View style={{ paddingHorizontal: 4, gap: 2 }}>
                    <Text
                      variant="small"
                      weight="600"
                      style={{ color: t.color.brandAccent, fontSize: 11 }}
                    >
                      {h.hours}
                    </Text>
                    <Text variant="small" weight="600" numberOfLines={1}>
                      {h.name}
                    </Text>
                    <Text variant="small" color="textMuted" numberOfLines={1}>
                      {`${h.category} · ${h.area}`}
                    </Text>
                    <View style={{ flexDirection: 'row', marginTop: 4 }}>
                      <Participating />
                    </View>
                  </View>
                </Card>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <ConfirmSheet
        visible={askNear}
        Icon={LocateFixed}
        tone="info"
        title="Use your location?"
        body="We use it once to sort hospitals by distance. It is not saved or shared."
        onClose={() => setAskNear(false)}
      >
        <Button
          label="Allow once"
          onPress={() => {
            setNear(true);
            setAskNear(false);
          }}
        />
        <Button variant="outline" label="Not now" onPress={() => setAskNear(false)} />
      </ConfirmSheet>
      <ConfirmSheet
        visible={filters}
        Icon={SlidersHorizontal}
        tone="info"
        title="Filter by type"
        body="Show one kind of facility."
        onClose={() => setFilters(false)}
      >
        <ListGroup>
          {categories.map((c) => (
            <RadioOption
              key={c}
              title={c}
              selected={category === c}
              onPress={() => setCategory(c)}
            />
          ))}
        </ListGroup>
        <Button label="Show results" onPress={() => setFilters(false)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}

/** H14 Hospital details · HS8 Choose a branch → bill reference */
export function HospitalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const h = useQuery({
    queryKey: ['health', 'hospital', id],
    queryFn: () => api.health.hospital(id),
  });
  const [branch, setBranch] = useState<string | null>(null);
  const [step, setStep] = useState<'info' | 'branch' | 'bill'>('info');
  const [bill, setBill] = useState('');
  const start = useMutation({
    mutationFn: () => api.health.start(id, bill.trim(), branch ?? undefined),
    onSuccess: (a) => {
      qc.invalidateQueries({ queryKey: hk.apps });
      router.replace({ pathname: '/health/apply/[id]/review', params: { id: a.id } });
    },
  });
  if (!h.data)
    return (
      <DetailScreen title="Hospital" onBack={back}>
        {h.isError ? (
          <Banner tone="danger">{errorMessage(h.error)}</Banner>
        ) : (
          <SkeletonList rows={2} />
        )}
      </DetailScreen>
    );
  const x = h.data;
  if (step === 'branch')
    return (
      <DetailScreen
        title="Choose a branch"
        onBack={() => setStep('info')}
        footer={<Button label="Continue" disabled={!branch} onPress={() => setStep('bill')} />}
      >
        <Text color="textSecondary">{`Where are you being treated at ${x.name}?`}</Text>
        <ListGroup>
          {x.branches.map((b) => (
            <RadioOption
              key={b.id}
              title={b.name}
              detail={b.address}
              selected={branch === b.name}
              onPress={() => setBranch(b.name)}
            />
          ))}
        </ListGroup>
      </DetailScreen>
    );
  if (step === 'bill')
    return (
      <DetailScreen
        title="Your bill"
        onBack={() => setStep(x.branches.length > 1 ? 'branch' : 'info')}
        footer={
          <Button
            label="Find my bill"
            disabled={bill.trim().length < 4}
            loading={start.isPending}
            onPress={() => start.mutate()}
          />
        }
      >
        <Text variant="heading2">Enter your bill reference</Text>
        <Text color="textSecondary">{`It is on the estimate or invoice from ${x.name}. We fetch the amount from the hospital.`}</Text>
        {start.isError && <Banner tone="danger">{errorMessage(start.error)}</Banner>}
        <TextField
          label="Bill reference"
          placeholder="e.g. CM-2026-0045"
          value={bill}
          onChangeText={setBill}
          autoCapitalize="characters"
        />
      </DetailScreen>
    );
  return (
    <DetailScreen
      title={x.name}
      onBack={back}
      footer={
        <Button
          label="Start a request here"
          onPress={() => setStep(x.branches.length > 1 ? 'branch' : 'bill')}
        />
      }
    >
      <PhotoGallery h={x} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pill label="Works with TrustLayer" tone="success" />
        <Pill label={x.category} tone="neutral" />
      </View>
      <ListGroup>
        <Row
          left={<IconCircle Icon={MapPin} size={34} />}
          title={x.address}
          detail={`${x.area}, ${x.city}`}
          chevron={false}
        />
        <Row left={<IconCircle Icon={Clock} size={34} />} title={x.hours} chevron={false} />
        <Row
          left={<IconCircle Icon={Stethoscope} size={34} />}
          title="Services"
          detail={x.services.join(' · ')}
          chevron={false}
        />
        <Row
          left={<IconCircle Icon={Building2} size={34} />}
          title={`${x.branches.length} ${x.branches.length === 1 ? 'branch' : 'branches'}`}
          detail={x.branches.map((b) => b.name).join(', ')}
          chevron={false}
        />
      </ListGroup>
      <Banner tone="info">
        The hospital sees your application status and amount, never your finances.
      </Banner>
    </DetailScreen>
  );
}

/** H14 hero photo with a counter and thumbnails. */
function PhotoGallery({ h }: { h: Hospital }) {
  const t = useTheme();
  const [i, setI] = useState(0);
  const photos = art.hospitals.map((_, k) => hospitalPhoto(h.id, k));
  return (
    <View style={{ gap: 8 }}>
      <View style={{ height: 190, borderRadius: 18, overflow: 'hidden' }}>
        <Image source={photos[i]} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
        <View
          style={{
            position: 'absolute',
            right: 10,
            bottom: 10,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: 999,
            backgroundColor: 'rgba(15,28,54,0.6)',
          }}
        >
          <Text variant="small" weight="600" style={{ color: '#ffffff', fontSize: 11 }}>
            {`${i + 1} / ${photos.length}`}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {photos.map((src, k) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={`Photo ${k + 1}`}
            onPress={() => setI(k)}
            style={{
              flex: 1,
              height: 52,
              borderRadius: 10,
              overflow: 'hidden',
              borderWidth: 2,
              borderColor: k === i ? t.color.brandAccent : 'transparent',
            }}
          >
            <Image source={src} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          </Pressable>
        ))}
      </View>
      <Text variant="small" color="textMuted">
        Illustrative photos.
      </Text>
    </View>
  );
}

/** HS9 Ask your hospital to join · HS9-a Request sent */
export function AskHospitalToJoinScreen() {
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const send = useMutation({ mutationFn: () => api.health.askToJoin(name.trim(), city.trim()) });
  if (send.isSuccess)
    return (
      <DetailScreen footer={<Button label="Back to search" onPress={back} />}>
        <Outcome Icon={Building2} title="Request sent" body={send.data.message} />
      </DetailScreen>
    );
  return (
    <DetailScreen
      title="Ask your hospital to join"
      onBack={back}
      footer={
        <Button
          label="Send request"
          disabled={!name.trim() || !city.trim()}
          loading={send.isPending}
          onPress={() => send.mutate()}
        />
      }
    >
      <Text color="textSecondary">
        Tell us where you are being treated. We will reach out to the hospital. We do not share your
        details with them.
      </Text>
      {send.isError && <Banner tone="danger">{errorMessage(send.error)}</Banner>}
      <TextField label="Hospital name" value={name} onChangeText={setName} />
      <TextField label="City" value={city} onChangeText={setCity} />
    </DetailScreen>
  );
}
