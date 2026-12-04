import { Stack } from 'expo-router';
import { AuthGuard } from '../../components/SpaceGuard';

export default function Layout() {
  return (
    <AuthGuard>
      <Stack screenOptions={{ headerShown: false }} />
    </AuthGuard>
  );
}
