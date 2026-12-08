import { Redirect } from 'expo-router';
import { initialSpace, useSession } from '@trustlayer/mobile-core';

/** Decides where the app opens: intro, PIN unlock, or this build's space. */
export default function Index() {
  const status = useSession((s) => s.status);
  if (status === 'signedOut') return <Redirect href="/welcome" />;
  if (status === 'locked') return <Redirect href="/unlock" />;
  if (status === 'signedIn')
    return <Redirect href={initialSpace === 'health' ? '/health' : '/credit'} />;
  return null;
}
