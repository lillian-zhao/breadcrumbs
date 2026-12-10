import {
  AndroidImportance,
  IosAuthorizationStatus,
  getPermissionsAsync,
  requestPermissionsAsync,
  scheduleNotificationAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
} from 'expo-notifications';
import { Platform } from 'react-native';

export const AUTO_CRUMB_NOTIFICATION_CHANNEL = 'auto-crumbs';

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await setNotificationChannelAsync(AUTO_CRUMB_NOTIFICATION_CHANNEL, {
    name: 'Automatic crumbs',
    importance: AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
  });
}

/** Ask for notification permission (and create the Android channel). Safe to call when enabling auto crumbs. */
export async function ensureAutoCrumbNotificationPermission() {
  if (Platform.OS === 'web') return false;
  await ensureAndroidChannel();
  const current = await getPermissionsAsync();
  if (current.granted || current.ios?.status === IosAuthorizationStatus.PROVISIONAL) {
    return true;
  }
  const asked = await requestPermissionsAsync();
  return Boolean(asked.granted || asked.ios?.status === IosAuthorizationStatus.PROVISIONAL);
}

/** Show a local notification after an automatic private crumb is saved. */
export async function notifyAutoCrumbCreated(input: {
  crumbId: string;
  placeName: string;
  city: string;
}) {
  if (Platform.OS === 'web') return;
  try {
    await ensureAndroidChannel();
    const permission = await getPermissionsAsync();
    if (!permission.granted && permission.ios?.status !== IosAuthorizationStatus.PROVISIONAL) {
      console.log('[AutoCrumb] Skipping notification: permission not granted');
      return;
    }

    const placeLabel =
      input.placeName === input.city ? input.placeName : `${input.placeName} · ${input.city}`;
    await scheduleNotificationAsync({
      content: {
        title: 'New private crumb',
        body: `Breadcrumbs saved your stay at ${placeLabel}.`,
        data: { type: 'auto-crumb', crumbId: input.crumbId },
        sound: 'default',
        ...(Platform.OS === 'android' ? { channelId: AUTO_CRUMB_NOTIFICATION_CHANNEL } : null),
      },
      trigger: null,
    });
    console.log('[AutoCrumb] Notification scheduled', { crumbId: input.crumbId });
  } catch (error) {
    console.warn('[AutoCrumb] Could not show notification.', error);
  }
}
