import { InstrumentSans_400Regular } from '@expo-google-fonts/instrument-sans/400Regular';
import { InstrumentSans_500Medium } from '@expo-google-fonts/instrument-sans/500Medium';
import { InstrumentSans_600SemiBold } from '@expo-google-fonts/instrument-sans/600SemiBold';
import { RedHatDisplay_700Bold } from '@expo-google-fonts/red-hat-display/700Bold';
import { RedHatDisplay_800ExtraBold } from '@expo-google-fonts/red-hat-display/800ExtraBold';
import NetInfo from '@react-native-community/netinfo';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { focusManager, onlineManager, QueryClient, useQueryClient } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { ApiError } from '@/api/client';
import { AuthProvider, useAuth } from '@/lib/auth';
import { outbox } from '@/lib/outbox';
import '@/lib/storage';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10_000,
      gcTime: 7 * 86_400_000,
      retry: (n, e) => n < 2 && !(e instanceof ApiError),
    },
  },
});
const persister = createSyncStoragePersister({ storage: localStorage, key: 'll_cache' });

if (Platform.OS !== 'web') {
  onlineManager.setEventListener((set) => NetInfo.addEventListener((s) => set(s.isConnected !== false)));
}

function Screens() {
  const { ready, user } = useAuth();
  const qc = useQueryClient();
  const signedIn = !!user;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  // Send waiting bookings when the app opens, comes back, or finds internet, and every 30 s in between.
  useEffect(() => {
    if (!signedIn) return;
    const flush = async () => {
      if ((await outbox.flush()) > 0) for (const key of ['requests', 'coupons', 'notifications']) void qc.invalidateQueries({ queryKey: [key] });
    };
    void flush();
    const net = NetInfo.addEventListener((s) => s.isConnected && void flush());
    const app = AppState.addEventListener('change', (s) => {
      if (Platform.OS !== 'web') focusManager.setFocused(s === 'active');
      if (s === 'active') void flush();
    });
    const timer = setInterval(flush, 30_000);
    return () => {
      net();
      app.remove();
      clearInterval(timer);
    };
  }, [signedIn, qc]);

  if (!ready) return null;
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="book-doctor" />
        <Stack.Screen name="emergency" />
        <Stack.Screen name="physiotherapy" />
        <Stack.Screen name="lab-tests" />
        <Stack.Screen name="request-checkup" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="coupons" />
        <Stack.Screen name="refer" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    RedHatDisplay_700Bold,
    RedHatDisplay_800ExtraBold,
  });
  if (!loaded && !error) return null;
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 7 * 86_400_000 }}>
      <AuthProvider>
        <Screens />
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}
