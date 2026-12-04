import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

export const AUTO_CRUMB_TASK = 'breadcrumbs-auto-crumb-location';

export type AutoCrumbZone = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
};

export type AutoCrumbSession = {
  startedAt: number;
  latitude: number;
  longitude: number;
  created: boolean;
};

export type AutoCrumbConfig = {
  enabled: boolean;
  stayMinutes: number;
  zones: AutoCrumbZone[];
};

const configFile = new File(Paths.document, 'auto-crumb-settings.json');
export const defaultAutoCrumbConfig: AutoCrumbConfig = { enabled: false, stayMinutes: 2, zones: [] };

export async function getAutoCrumbConfig(): Promise<AutoCrumbConfig> {
  if (!configFile.exists) return defaultAutoCrumbConfig;
  try {
    const value = (await configFile.json()) as Partial<AutoCrumbConfig>;
    return {
      enabled: value.enabled ?? false,
      stayMinutes: value.stayMinutes ?? 2,
      zones: Array.isArray(value.zones) ? value.zones : [],
    };
  } catch {
    return defaultAutoCrumbConfig;
  }
}

export async function updateAutoCrumbConfig(patch: Partial<AutoCrumbConfig>) {
  const next = { ...(await getAutoCrumbConfig()), ...patch };
  if (!configFile.exists) configFile.create({ intermediates: true });
  await configFile.write(JSON.stringify(next));
  return next;
}

/** Request and log a fresh fix after sign-in when automatic crumbs are enabled.
 * This is diagnostic only: it does not start or end a stay or create a crumb.
 */
export async function logAutoCrumbLocationAfterSignIn() {
  if (Platform.OS === 'web') return;

  try {
    const config = await getAutoCrumbConfig();
    if (!config.enabled) return;

    const permission = await Location.getForegroundPermissionsAsync();
    if (permission.status !== 'granted') {
      console.log('[AutoCrumb] Sign-in location check skipped: foreground permission is not granted.');
      return;
    }

    const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    console.log('[AutoCrumb] Sign-in location fix', {
      timestamp: new Date(location.timestamp).toISOString(),
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
      accuracyMeters: location.coords.accuracy,
    });
  } catch (error) {
    console.warn('[AutoCrumb] Could not get a sign-in location fix.', error);
  }
}

export async function resetAutoCrumbSession() {
  const sessionFile = new File(Paths.document, 'auto-crumb-session.json');
  if (sessionFile.exists) sessionFile.delete();
}

async function registerAutoCrumbTask() {
  if (!(await TaskManager.isAvailableAsync())) {
    throw new Error('Background location needs a development or store build of Breadcrumbs.');
  }
  if (await TaskManager.isTaskRegisteredAsync(AUTO_CRUMB_TASK)) {
    await Location.stopLocationUpdatesAsync(AUTO_CRUMB_TASK);
  }
  await Location.startLocationUpdatesAsync(AUTO_CRUMB_TASK, {
    accuracy: Location.Accuracy.Balanced,
    timeInterval: 60 * 1000,
    distanceInterval: 75,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Breadcrumbs is tracking long stays',
      notificationBody: 'Private crumbs are created after you stay in one place.',
      killServiceOnDestroy: false,
    },
  });
}

export async function startAutoCrumbTracking() {
  if (Platform.OS === 'web') throw new Error('Automatic crumbs are available in the iOS and Android apps.');
  const foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== 'granted') throw new Error('Allow location access to turn on automatic crumbs.');
  const background = await Location.requestBackgroundPermissionsAsync();
  if (background.status !== 'granted') throw new Error('Allow background location so Breadcrumbs can notice long stays.');
  await registerAutoCrumbTask();
}

/** Restart an already-enabled feature after login without prompting for permission. */
export async function resumeAutoCrumbTracking() {
  if (Platform.OS === 'web') return false;
  const [foreground, background] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
  ]);
  if (foreground.status !== 'granted' || background.status !== 'granted') {
    console.warn('[AutoCrumb] Tracking remains enabled in account settings, but location permission is unavailable.');
    return false;
  }
  try {
    await registerAutoCrumbTask();
    return true;
  } catch (error) {
    console.warn('[AutoCrumb] Could not resume background tracking.', error);
    return false;
  }
}

export async function stopAutoCrumbTracking() {
  if (await TaskManager.isTaskRegisteredAsync(AUTO_CRUMB_TASK)) {
    await Location.stopLocationUpdatesAsync(AUTO_CRUMB_TASK);
  }
}
