import { Redirect } from 'expo-router';
import { initialSpace } from '@trustlayer/mobile-core';

/** Opens the space this store build is for. */
export default function Index() {
  return <Redirect href={initialSpace === 'health' ? '/health' : '/credit'} />;
}
