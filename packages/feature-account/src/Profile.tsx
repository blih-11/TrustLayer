import { useStepUp } from './Password';
import { useEffect, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import {
  Bell,
  Building2,
  Camera,
  Download,
  HeartPulse,
  HelpCircle,
  History,
  IdCard,
  KeyRound,
  Landmark,
  Link2,
  LogOut,
  MessageSquare,
  Shield,
  ShieldCheck,
  Smartphone,
  Trash2,
  TrendingUp,
  User,
} from 'lucide-react-native';
import { consentLabels, type ConsentPurpose, type Space } from '@trustlayer/types';
import {
  api,
  ApiRequestError,
  biometricsAvailable,
  confirmWithBiometrics,
  errorMessage,
  relativeTime,
  secureStorage,
  shortDate,
  useMutation,
  useQuery,
  useProfilePhoto,
  useQueryClient,
  useSession,
} from '@trustlayer/mobile-core';
import {
  Avatar,
  Banner,
  Button,
  Card,
  ConfirmSheet,
  DetailScreen,
  IconCircle,
  KeyValue,
  ListGroup,
  Outcome,
  Pill,
  Row,
  Screen,
  SkeletonList,
  TabHeader,
  Text,
  TextField,
  ToggleRow,
} from '@trustlayer/ui-native';
import { useIdentity } from './IdentityBanner';
import { PinEntry } from './PinEntry';
import { maskContact } from './contact';

const back = () => router.back();
const useProfile = () => useQuery({ queryKey: ['profile'], queryFn: api.me.getProfile });
const useConsents = () => useQuery({ queryKey: ['consents'], queryFn: api.consents.list });

/** C12 Profile (Credit) · H12 Profile (Healthcare) */
export function ProfileScreen({ space }: { space: Space }) {
  const profile = useProfile();
  const identity = useIdentity();
  const { contact, signOut } = useSession();
  const [out, setOut] = useState(false);
  const [photoSheet, setPhotoSheet] = useState(false);
  const { uri: photo, setUri } = useProfilePhoto();
  const name = profile.data ? `${profile.data.firstName} ${profile.data.lastName}` : 'Your profile';
  const full = identity.data?.access === 'full';
  const go = (p: string) => () => router.push(p as never);
  // C12-b Move and scale: the system cropper (allowsEditing, square) does the framing.
  const pick = async (from: 'camera' | 'library') => {
    setPhotoSheet(false);
    if (from === 'camera') {
      const p = await ImagePicker.requestCameraPermissionsAsync();
      if (!p.granted) return;
    }
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    };
    const res =
      from === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (!res.canceled && res.assets[0]) await setUri(res.assets[0].uri);
  };
  return (
    <Screen>
      <TabHeader title="Profile" subtitle="Identity, consent and security" />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          onPress={() => setPhotoSheet(true)}
        >
          <Avatar name={name} size={64} source={photo ? { uri: photo } : null} />
          <View
            style={{
              position: 'absolute',
              right: -2,
              bottom: -2,
              width: 24,
              height: 24,
              borderRadius: 12,
              backgroundColor: '#0B7A6D',
              borderWidth: 2,
              borderColor: '#ffffff',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Camera color="#ffffff" size={12} />
          </View>
        </Pressable>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading4">{name}</Text>
          <Text variant="small" color="textMuted">
            {maskContact(contact)}
          </Text>
          <Pressable onPress={() => setPhotoSheet(true)} accessibilityRole="button" hitSlop={6}>
            <Text variant="small" weight="600" color="brandAccent">
              Change photo
            </Text>
          </Pressable>
        </View>
        <Pill
          label={
            full ? 'Verified' : identity.data?.access === 'in_review' ? 'In review' : 'Basic access'
          }
          tone={full ? 'success' : 'warning'}
        />
      </Card>
      <ListGroup title="Account">
        <Row
          left={<IconCircle Icon={IdCard} size={34} />}
          title={space === 'credit' ? 'Financial identity' : 'Identity'}
          detail={full ? 'NIN and BVN verified' : 'Verify your NIN and BVN'}
          onPress={go('/account/identity')}
        />
        <Row
          left={<IconCircle Icon={User} size={34} />}
          title="Personal details"
          detail="Name and date of birth"
          onPress={go('/account/personal')}
        />
        {space === 'credit' ? (
          <Row
            left={<IconCircle Icon={Link2} size={34} />}
            title="Connected accounts"
            detail="Banks and mobile money"
            onPress={go('/credit/accounts')}
          />
        ) : (
          <Row
            left={<IconCircle Icon={Landmark} size={34} />}
            title="Linked accounts"
            detail="Where you pay from"
            onPress={go('/health/linked')}
          />
        )}
      </ListGroup>
      <ListGroup title="Privacy and security">
        <Row
          left={<IconCircle Icon={ShieldCheck} size={34} />}
          title="Consent"
          detail="What you share and with whom"
          onPress={go('/account/consent')}
        />
        <Row
          left={<IconCircle Icon={Shield} size={34} />}
          title="Security"
          detail="PIN, biometrics and devices"
          onPress={go('/account/security')}
        />
        <Row
          left={<IconCircle Icon={History} size={34} />}
          title="Sign-in activity"
          detail="Where your account is signed in"
          onPress={go('/account/devices')}
        />
        <Row
          left={<IconCircle Icon={Download} size={34} />}
          title="Your data and privacy"
          detail="Export or delete your data"
          onPress={go('/account/privacy')}
        />
      </ListGroup>
      <ListGroup title="More">
        {space === 'credit' ? (
          <Row
            left={<IconCircle Icon={HeartPulse} size={34} />}
            title="Hospital financing"
            detail="TrustLayer Healthcare, same account"
            onPress={() => router.replace('/health')}
          />
        ) : (
          <Row
            left={<IconCircle Icon={TrendingUp} size={34} />}
            title="Financial profile"
            detail="TrustLayer Credit · optional"
            onPress={() => router.replace('/credit')}
          />
        )}
        <Row
          left={<IconCircle Icon={Bell} size={34} />}
          title="Notification settings"
          onPress={go('/account/notifications')}
        />
        <Row
          left={<IconCircle Icon={HelpCircle} size={34} />}
          title="Help and support"
          onPress={go('/support')}
        />
      </ListGroup>
      <Button variant="outline" label="Sign out" onPress={() => setOut(true)} />
      {/* C12-a Profile photo options */}
      <ConfirmSheet
        visible={photoSheet}
        Icon={Camera}
        tone="info"
        title="Profile photo"
        body="Shown to you and to lenders you choose to share with."
        onClose={() => setPhotoSheet(false)}
      >
        <Button variant="outline" label="Take a photo" onPress={() => pick('camera')} />
        <Button variant="outline" label="Choose from your photos" onPress={() => pick('library')} />
        {photo && (
          <Button
            variant="danger"
            label="Remove photo"
            onPress={async () => {
              setPhotoSheet(false);
              await setUri(null);
            }}
          />
        )}
        <Button variant="ghost" label="Cancel" onPress={() => setPhotoSheet(false)} />
      </ConfirmSheet>
      <ConfirmSheet
        visible={out}
        Icon={LogOut}
        tone="neutral"
        title="Sign out?"
        body="You will need your phone or email and a code to sign in again on this device."
        onClose={() => setOut(false)}
      >
        <Button
          variant="danger"
          label="Sign out"
          onPress={async () => {
            const rt = useSession.getState().refreshToken;
            if (rt) api.auth.logout(rt).catch(() => {});
            setOut(false);
            await signOut();
            router.replace('/');
          }}
        />
        <Button variant="outline" label="Stay signed in" onPress={() => setOut(false)} />
      </ConfirmSheet>
    </Screen>
  );
}

/** C2 Financial identity · C2-a incomplete · C2-b in review */
export function IdentityDetailScreen() {
  const identity = useIdentity();
  const d = identity.data;
  const label = (s: string) =>
    s === 'verified'
      ? 'Verified'
      : s === 'in_review' || s === 'pending'
        ? 'In review'
        : 'Not verified';
  const tone = (s: string) =>
    s === 'verified' ? 'success' : s === 'in_review' || s === 'pending' ? 'info' : 'warning';
  return (
    <DetailScreen
      title="Financial identity"
      onBack={back}
      footer={
        d && d.access === 'basic' ? (
          <Button label="Verify identity" onPress={() => router.push('/identity')} />
        ) : undefined
      }
    >
      {!d ? (
        <SkeletonList rows={2} />
      ) : (
        <>
          <Outcome
            Icon={d.access === 'full' ? ShieldCheck : Shield}
            tone={d.access === 'full' ? 'success' : d.access === 'in_review' ? 'info' : 'warning'}
            title={
              d.access === 'full'
                ? 'Full access'
                : d.access === 'in_review'
                  ? 'In review'
                  : 'Basic access'
            }
            body={
              d.access === 'full'
                ? 'Your identity is verified. You can run analyses, apply for financing and share with people you choose.'
                : d.access === 'in_review'
                  ? 'A person is checking your details. This usually takes 1 to 2 working days.'
                  : 'Verify your NIN and BVN to unlock analysis, financing and sharing.'
            }
          />
          <ListGroup>
            <Row
              left={<IconCircle Icon={IdCard} size={34} />}
              title="NIN"
              detail="National Identification Number · NIMC"
              right={<Pill label={label(d.nin)} tone={tone(d.nin)} />}
              chevron={false}
            />
            <Row
              left={<IconCircle Icon={Landmark} size={34} />}
              title="BVN"
              detail="Bank Verification Number"
              right={<Pill label={label(d.bvn)} tone={tone(d.bvn)} />}
              chevron={false}
            />
          </ListGroup>
          <Text variant="small" color="textMuted">
            We only use your NIN and BVN to confirm who you are. They are never shared with lenders
            or hospitals.
          </Text>
        </>
      )}
    </DetailScreen>
  );
}

/** C15 / H16 Personal details */
export function PersonalDetailsScreen() {
  const qc = useQueryClient();
  const profile = useProfile();
  const contact = useSession((s) => s.contact);
  const setFirstName = useSession((s) => s.setFirstName);
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  useEffect(() => {
    if (profile.data) {
      setFirst(profile.data.firstName);
      setLast(profile.data.lastName);
    }
  }, [profile.data]);
  const save = useMutation({
    mutationFn: () =>
      api.me.updateProfile({
        firstName: first.trim(),
        lastName: last.trim(),
        dateOfBirth: profile.data?.dateOfBirth,
      }),
    onSuccess: async (p) => {
      qc.setQueryData(['profile'], p);
      await setFirstName(p.firstName);
      router.back();
    },
  });
  return (
    <DetailScreen
      title="Personal details"
      onBack={back}
      footer={
        <Button
          label="Save"
          disabled={!first.trim() || !last.trim()}
          loading={save.isPending}
          onPress={() => save.mutate()}
        />
      }
    >
      {save.isError && <Banner tone="danger">{errorMessage(save.error)}</Banner>}
      <TextField label="First name" value={first} onChangeText={setFirst} />
      <TextField label="Last name" value={last} onChangeText={setLast} />
      <Card style={{ paddingVertical: 4 }}>
        <KeyValue label={contact?.phone ? 'Phone' : 'Email'} value={maskContact(contact)} />
        <KeyValue
          label="Date of birth"
          value={profile.data?.dateOfBirth ? shortDate(profile.data.dateOfBirth) : 'From your NIN'}
        />
      </Card>
      <Text variant="small" color="textMuted">
        Your date of birth comes from your verified NIN. To change your phone or email, contact
        support.
      </Text>
    </DetailScreen>
  );
}

/** C8 Consent · C8-a all off · C8-b expired · C8-d revoke */
export function ConsentScreen() {
  const qc = useQueryClient();
  const consents = useConsents();
  const [revoke, setRevoke] = useState<ConsentPurpose | null>(null);
  const stepUp = useStepUp();
  const update = useMutation({
    mutationFn: (p: { purpose: ConsentPurpose; granted: boolean }) =>
      api.consents.update(p.purpose, p.granted),
    onSuccess: () => {
      setRevoke(null);
      qc.invalidateQueries({ queryKey: ['consents'] });
    },
  });
  const list = consents.data ?? [];
  const allOff = list.length > 0 && list.filter((c) => !c.required).every((c) => !c.granted);
  const expired = list.some((c) => c.expiresAt && Date.parse(c.expiresAt) < Date.now());
  return (
    <DetailScreen
      title="Consent"
      onBack={back}
      footer={
        <Button
          variant="outline"
          label="See consent history"
          onPress={() => router.push('/account/consent-history')}
        />
      }
    >
      <Text color="textSecondary">
        Choose what TrustLayer may read. Lenders and hospitals only see a result after you approve
        each request.
      </Text>
      {allOff && (
        <Banner tone="warning">
          Everything optional is off. Your summary and analysis will use only the documents you
          upload.
        </Banner>
      )}
      {expired && (
        <Banner tone="warning">
          One permission has expired. Turn it on again to keep your data fresh.
        </Banner>
      )}
      {update.isError && <Banner tone="danger">{errorMessage(update.error)}</Banner>}
      {consents.isPending ? (
        <SkeletonList rows={4} />
      ) : (
        <ListGroup title="What we read">
          {list.map((c) => (
            <ToggleRow
              key={c.purpose}
              title={consentLabels[c.purpose].title}
              detail={
                c.required
                  ? `${consentLabels[c.purpose].detail} · required`
                  : consentLabels[c.purpose].detail
              }
              value={c.granted}
              disabled={c.required}
              onChange={(v) =>
                v ? update.mutate({ purpose: c.purpose, granted: true }) : setRevoke(c.purpose)
              }
            />
          ))}
        </ListGroup>
      )}
      <ListGroup title="Who can see a result">
        <Row
          left={<IconCircle Icon={Building2} size={34} />}
          title="Lenders and hospitals"
          detail="None right now. Each request asks you first."
          chevron={false}
        />
      </ListGroup>
      {stepUp.sheet}
      <ConfirmSheet
        visible={revoke !== null}
        Icon={ShieldCheck}
        tone="warning"
        title={`Turn off ${revoke ? consentLabels[revoke].title.toLowerCase() : ''}?`}
        body="We stop reading this data from now on. Analyses already made stay as they are."
        onClose={() => setRevoke(null)}
      >
        <Button
          variant="danger"
          label="Turn off"
          loading={update.isPending}
          onPress={async () => {
            if (!revoke) return;
            const p = revoke;
            setRevoke(null);
            if (await stepUp.confirm(`Turn off ${consentLabels[p].title.toLowerCase()}`))
              update.mutate({ purpose: p, granted: false });
          }}
        />
        <Button variant="outline" label="Keep it on" onPress={() => setRevoke(null)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}

/** C8-c Consent history */
export function ConsentHistoryScreen() {
  const consents = useConsents();
  return (
    <DetailScreen title="Consent history" onBack={back}>
      {consents.isPending ? (
        <SkeletonList />
      ) : (
        <ListGroup>
          {consents.data!.map((c) => (
            <Row
              key={c.purpose}
              left={<IconCircle Icon={History} size={34} />}
              title={`${consentLabels[c.purpose].title} ${c.granted ? 'allowed' : 'turned off'}`}
              detail={c.updatedAt ? `${shortDate(c.updatedAt)} · by you` : 'Not changed yet'}
              chevron={false}
            />
          ))}
        </ListGroup>
      )}
      <Text variant="small" color="textMuted">
        Every change is recorded. You can ask for a full record in Your data and privacy.
      </Text>
    </DetailScreen>
  );
}

/** C10 Security · C10-a biometrics off · C10-c sign out all devices */
export function SecurityScreen() {
  const { biometrics, setBiometrics, signOut } = useSession();
  const [available, setAvailable] = useState(true);
  const [all, setAll] = useState(false);
  useEffect(() => {
    biometricsAvailable().then(setAvailable);
  }, []);
  const outAll = useMutation({
    mutationFn: api.auth.logoutAll,
    onSuccess: async () => {
      setAll(false);
      await signOut();
      router.replace('/');
    },
  });
  return (
    <DetailScreen title="Security" onBack={back}>
      <ListGroup>
        <ToggleRow
          title="Biometrics"
          detail={available ? 'Unlock with fingerprint or face' : 'Not set up on this device'}
          value={biometrics}
          disabled={!available}
          onChange={async (v) => {
            if (v && !(await confirmWithBiometrics('Turn on biometrics'))) return;
            await setBiometrics(v);
          }}
        />
        <Row
          left={<IconCircle Icon={KeyRound} size={34} />}
          title="Change PIN"
          onPress={() => router.push('/account/change-pin')}
        />
        <Row
          left={<IconCircle Icon={Smartphone} size={34} />}
          title="Other devices"
          detail="See where you are signed in"
          onPress={() => router.push('/account/devices')}
        />
      </ListGroup>
      {!biometrics && (
        <Banner tone="info">Biometrics are off. You will unlock with your PIN.</Banner>
      )}
      <Button variant="outline" label="Sign out of all devices" onPress={() => setAll(true)} />
      <ConfirmSheet
        visible={all}
        Icon={LogOut}
        title="Sign out of all devices?"
        body="Every device, including this one, will need a code and PIN to sign in again."
        onClose={() => setAll(false)}
      >
        <Button
          variant="danger"
          label="Sign out everywhere"
          loading={outAll.isPending}
          onPress={() => outAll.mutate()}
        />
        <Button variant="outline" label="Cancel" onPress={() => setAll(false)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}

/** C10-b Other devices · CS3 Sign-in activity */
export function DevicesScreen() {
  const qc = useQueryClient();
  const devices = useQuery({ queryKey: ['devices'], queryFn: api.devices.list });
  const remove = useMutation({
    mutationFn: api.devices.remove,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['devices'] }),
  });
  return (
    <DetailScreen title="Sign-in activity" onBack={back}>
      {devices.isPending ? (
        <SkeletonList rows={3} />
      ) : (
        devices.data!.map((d) => (
          <Card key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconCircle Icon={Smartphone} size={36} />
            <View style={{ flex: 1 }}>
              <Text weight="600">{d.label}</Text>
              <Text
                variant="small"
                color="textMuted"
              >{`${d.location} · ${d.current ? 'This device' : relativeTime(d.lastSeen)}`}</Text>
            </View>
            {d.current ? (
              <Pill label="This device" tone="success" />
            ) : (
              <Button
                variant="ghost"
                fullWidth={false}
                label="Sign out"
                loading={remove.isPending && remove.variables === d.id}
                onPress={() => remove.mutate(d.id)}
              />
            )}
          </Card>
        ))
      )}
      <Banner tone="info">Do not recognise a device? Sign it out and change your PIN.</Banner>
    </DetailScreen>
  );
}

/** C14 Change PIN · C14-a wrong · C14-b new · C14-c confirm · C14-d mismatch · C14-e updated */
export function ChangePinScreen() {
  const [stage, setStage] = useState<'current' | 'new' | 'confirm' | 'done'>('current');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  if (stage === 'done') {
    return (
      <DetailScreen footer={<Button label="Done" onPress={() => router.back()} />}>
        <Outcome
          Icon={ShieldCheck}
          title="PIN updated"
          body="Use your new PIN next time you unlock TrustLayer."
        />
      </DetailScreen>
    );
  }
  if (stage === 'current')
    return (
      <PinEntry
        key="current"
        onBack={back}
        title="Enter your current PIN"
        onComplete={(p) => {
          setCurrent(p);
          setStage('new');
        }}
      />
    );
  if (stage === 'new')
    return (
      <PinEntry
        key="new"
        onBack={() => setStage('current')}
        title="Create a new PIN"
        note="Avoid obvious PINs such as 123456."
        onComplete={(p) => {
          if (p === current) return 'Choose a PIN you have not used before.';
          setNext(p);
          setStage('confirm');
        }}
      />
    );
  return (
    <PinEntry
      key="confirm"
      onBack={() => setStage('new')}
      title="Confirm your new PIN"
      onComplete={async (p) => {
        if (p !== next) return 'PINs do not match. Try again.';
        try {
          await api.auth.changePin(current, next);
          setStage('done');
        } catch (e) {
          if (e instanceof ApiRequestError && e.status === 401) {
            setStage('current');
            return;
          }
          return errorMessage(e);
        }
      }}
    />
  );
}

const NOTIF_KEY = 'trustlayer.notifications.v1';
const notifDefaults = {
  security: true,
  verification: true,
  data: true,
  results: true,
  payments: true,
  tips: false,
};

/** C16 / H17 Notification settings */
export function NotificationSettingsScreen() {
  const [prefs, setPrefs] = useState(notifDefaults);
  useEffect(() => {
    secureStorage.get(NOTIF_KEY).then((v) => v && setPrefs({ ...notifDefaults, ...JSON.parse(v) }));
  }, []);
  const set = (k: keyof typeof notifDefaults) => (v: boolean) => {
    const next = { ...prefs, [k]: v };
    setPrefs(next);
    secureStorage.set(NOTIF_KEY, JSON.stringify(next));
  };
  return (
    <DetailScreen title="Notification settings" onBack={back}>
      <ListGroup>
        <ToggleRow
          title="Security alerts"
          detail="Always on for your safety"
          value
          disabled
          onChange={() => {}}
        />
        <ToggleRow
          title="Verification updates"
          value={prefs.verification}
          onChange={set('verification')}
        />
        <ToggleRow
          title="Data connections"
          detail="When a source needs attention"
          value={prefs.data}
          onChange={set('data')}
        />
        <ToggleRow title="Results and decisions" value={prefs.results} onChange={set('results')} />
        <ToggleRow
          title="Payments and reminders"
          value={prefs.payments}
          onChange={set('payments')}
        />
        <ToggleRow title="Tips and product news" value={prefs.tips} onChange={set('tips')} />
      </ListGroup>
      <Text variant="small" color="textMuted">
        Notifications never show financial or health details on your lock screen.
      </Text>
    </DetailScreen>
  );
}

/** C17 / H11 Help and support */
export function HelpScreen() {
  const faqs = [
    [
      'What is an outcome band?',
      'A plain description of your profile, with how confident we are. It is not a credit score or a lending decision.',
    ],
    [
      'Who can see my data?',
      'Only you, unless you approve a specific request from a lender or hospital.',
    ],
    [
      'How do I correct something?',
      'Open your result and choose Request correction or review. A person replies within 2 working days.',
    ],
  ];
  return (
    <DetailScreen
      title="Help and support"
      onBack={back}
      footer={
        <Button
          label="Message support"
          onPress={() => Linking.openURL('mailto:support@trustlayer.africa')}
        />
      }
    >
      {faqs.map(([q, a]) => (
        <Card key={q} style={{ gap: 4 }}>
          <Text weight="600">{q}</Text>
          <Text variant="small" color="textSecondary">
            {a}
          </Text>
        </Card>
      ))}
      <ListGroup>
        <Row
          left={<IconCircle Icon={MessageSquare} size={34} />}
          title="Ask TrustLayer"
          detail="Quick answers about your own data"
          onPress={() => router.push('/ask')}
        />
      </ListGroup>
    </DetailScreen>
  );
}

/** C18 Your data and privacy · C20 Delete account · C21 Export requested */
export function PrivacyScreen() {
  const { signOut } = useSession();
  const [del, setDel] = useState(false);
  const exp = useMutation({ mutationFn: api.account.exportData });
  const remove = useMutation({
    mutationFn: api.account.remove,
    onSuccess: async () => {
      await signOut();
      router.replace('/');
    },
  });
  return (
    <DetailScreen title="Your data and privacy" onBack={back}>
      <Text color="textSecondary">
        You own your data. Export a copy or delete your account at any time, as the Nigeria Data
        Protection Act allows.
      </Text>
      {exp.isSuccess ? (
        <Banner tone="success" title="Export requested">
          {exp.data.message}
        </Banner>
      ) : (
        <ListGroup>
          <Row
            left={<IconCircle Icon={Download} size={34} />}
            title="Export my data"
            detail="A copy of everything we hold, by email"
            onPress={() => exp.mutate()}
            right={exp.isPending ? <Text variant="small">…</Text> : undefined}
          />
        </ListGroup>
      )}
      <ListGroup>
        <Row
          left={<IconCircle Icon={Trash2} size={34} />}
          title="Delete my account"
          detail="Removes your profile and data"
          destructive
          onPress={() => setDel(true)}
        />
      </ListGroup>
      <ConfirmSheet
        visible={del}
        Icon={Trash2}
        title="Delete your account?"
        body="Your profile, connections and documents are deleted. Records we must keep by law, such as completed financing, are kept and locked."
        onClose={() => setDel(false)}
      >
        <Button
          variant="danger"
          label="Delete account"
          loading={remove.isPending}
          onPress={() => remove.mutate()}
        />
        <Button variant="outline" label="Keep my account" onPress={() => setDel(false)} />
      </ConfirmSheet>
    </DetailScreen>
  );
}
