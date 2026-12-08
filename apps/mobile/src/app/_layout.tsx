import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
// Import single weights so the bundle only carries the fonts the design uses.
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { IBMPlexMono_400Regular } from '@expo-google-fonts/ibm-plex-mono/400Regular';
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium';
import { Providers, useSession } from '@trustlayer/mobile-core';
import { useTheme } from '@trustlayer/ui-native';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <Providers>
      <Root />
    </Providers>
  );
}

function Root() {
  const t = useTheme();
  const status = useSession((s) => s.status);
  const [loaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });
  const ready = loaded && status !== 'loading';

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      {/* Switching spaces replaces one tab navigator with the other: same app, same session. */}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: t.color.backgroundPrimary },
        }}
      >
        <Stack.Screen name="credit" options={{ animation: 'fade' }} />
        <Stack.Screen name="health" options={{ animation: 'fade' }} />
        <Stack.Screen name="index" options={{ animation: 'none' }} />
      </Stack>
    </>
  );
}
