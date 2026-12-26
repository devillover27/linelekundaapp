import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { api } from '@/api/client';

let saved: string | null = null;

/** Best effort. Without permission or Firebase setup the app still works; news shows under the bell. */
export async function registerPush() {
  if (Platform.OS === 'web' || !Device.isDevice || Constants.executionEnvironment === ExecutionEnvironment.StoreClient)
    return;
  try {
    const N = await import('expo-notifications');
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('default', { name: 'Booking updates', importance: N.AndroidImportance.HIGH });
    }
    const { granted } = await N.requestPermissionsAsync();
    if (!granted) return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data } = await N.getExpoPushTokenAsync({ projectId });
    await api.savePushToken(data);
    saved = data;
  } catch (e) {
    console.warn('Push notifications are not available', e);
  }
}

/** So the next person who uses this phone does not get this patient's messages. */
export async function unregisterPush() {
  if (saved) await api.removePushToken(saved).catch(() => {});
  saved = null;
}
