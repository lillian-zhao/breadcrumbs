import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { File, Paths } from 'expo-file-system';
import { AssetField, MediaType, Query, getPermissionsAsync } from 'expo-media-library/next';
import { Platform } from 'react-native';

import { api } from '@/models/api/client';
import { getCurrentUserId } from '@/models/api/auth';
import { notifyAutoCrumbCreated } from '@/models/auto-crumb-notifications';
import { uploadPhoto } from '@/models/upload';

import { AUTO_CRUMB_TASK, getAutoCrumbConfig, type AutoCrumbSession } from './auto-crumbs';

type Coordinates = { latitude: number; longitude: number };
/** Ignore fixes too uncertain to reliably identify a stay or a departure. */
const MAX_LOCATION_ACCURACY_METERS = 65;
const MAX_PHOTO_DISTANCE_METERS = 250;
const PHOTO_MATCH_LOOKBACK_MS = 15 * 60 * 1000;
const LOCATION_RETRY_COOLDOWN_MS = 5 * 60 * 1000;
/** Android often flushes a backlog of pings in one task run; never mint more than one crumb from that dump. */
const MAX_CRUMBS_PER_BATCH = 1;
const DEPARTURE_DISTANCE_METERS = 120;
const actorFor = (userId: string) => ({ userId });
const sessionFile = new File(Paths.document, 'auto-crumb-session.json');
const locationRetryFile = new File(Paths.document, 'auto-crumb-location-retry.json');
const logAutoCrumb = (message: string, details?: Record<string, unknown>) => {
  console.log(`[AutoCrumb] ${message}`, details ?? '');
};
let locationRetryInFlight: Promise<void> | null = null;

async function requestDiagnosticLocationRetry(reason: string) {
  if (locationRetryInFlight) {
    logAutoCrumb('Skipping location retry: another retry is already running', { reason });
    return locationRetryInFlight;
  }

  locationRetryInFlight = (async () => {
    const userId = getCurrentUserId();
    if (!userId || !(await getAutoCrumbConfig()).enabled) return;

    let lastAttemptAt = 0;
    if (locationRetryFile.exists) {
      try {
        const saved = (await locationRetryFile.json()) as { lastAttemptAt?: number };
        lastAttemptAt = saved.lastAttemptAt ?? 0;
      } catch {
        // A corrupt throttle file should not prevent a single recovery attempt.
      }
    }

    const now = Date.now();
    const timeSinceLastAttempt = now - lastAttemptAt;
    if (timeSinceLastAttempt < LOCATION_RETRY_COOLDOWN_MS) {
      logAutoCrumb('Skipping location retry: rate limited', {
        reason,
        retryInSeconds: Math.ceil((LOCATION_RETRY_COOLDOWN_MS - timeSinceLastAttempt) / 1000),
      });
      return;
    }

    try {
      if (!locationRetryFile.exists) locationRetryFile.create({ intermediates: true });
      await locationRetryFile.write(JSON.stringify({ lastAttemptAt: now }));
    } catch (error) {
      console.warn('[AutoCrumb] Could not save location retry limit; skipping the retry.', error);
      return;
    }

    logAutoCrumb('Requesting one diagnostic location retry', { reason });
    try {
      const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      logAutoCrumb('Diagnostic location retry received (not used for stay detection)', {
        timestamp: new Date(location.timestamp).toISOString(),
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracyMeters: location.coords.accuracy,
        meetsAccuracyThreshold:
          location.coords.accuracy != null && location.coords.accuracy <= MAX_LOCATION_ACCURACY_METERS,
      });
    } catch (error) {
      console.warn('[AutoCrumb] Diagnostic location retry failed.', error);
    }
  })();

  try {
    await locationRetryInFlight;
  } finally {
    locationRetryInFlight = null;
  }
}

function distanceMeters(a: Coordinates, b: Coordinates) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLng = radians(b.longitude - a.longitude);
  const value =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

function locationTimestamp(update: Location.LocationObject) {
  return update.timestamp || Date.now();
}

async function matchingPhotos(session: AutoCrumbSession, until: Date): Promise<string[]> {
  try {
    const permission = await getPermissionsAsync(false, ['photo']);
    if (permission.status !== 'granted') {
      logAutoCrumb('Skipping automatic photo matching: photo permission is not granted', {
        status: permission.status,
        accessPrivileges: permission.accessPrivileges,
      });
      return [];
    }
    const matchFrom = session.startedAt - PHOTO_MATCH_LOOKBACK_MS;
    logAutoCrumb('Searching photos for stay', {
      startedAt: new Date(session.startedAt).toISOString(),
      matchFrom: new Date(matchFrom).toISOString(),
      endedAt: until.toISOString(),
      photoAccess: permission.accessPrivileges ?? 'unknown',
    });
    const assets = await new Query()
      .eq(AssetField.MEDIA_TYPE, MediaType.IMAGE)
      // Query's native date predicates use milliseconds; Asset.getCreationTime() uses seconds.
      .gte(AssetField.CREATION_TIME, matchFrom)
      .lte(AssetField.CREATION_TIME, until.getTime())
      .orderBy(AssetField.CREATION_TIME)
      .limit(30)
      .exe();
    logAutoCrumb('Photo query returned candidates', { count: assets.length });
    const ids: string[] = [];
    for (const asset of assets) {
      if (ids.length >= 4) break;
      const [createdAt, location] = await Promise.all([asset.getCreationTime(), asset.getLocation()]);
      if (createdAt == null) {
        logAutoCrumb('Skipping photo candidate: creation time is unavailable');
        continue;
      }
      if (!location) {
        logAutoCrumb('Skipping photo candidate: GPS location metadata is unavailable', {
          createdAt: new Date(createdAt * 1000).toISOString(),
        });
        continue;
      }
      const distanceFromStay = distanceMeters(session, location);
      if (distanceFromStay > MAX_PHOTO_DISTANCE_METERS) {
        logAutoCrumb('Skipping photo candidate: it is too far from the stay', {
          createdAt: new Date(createdAt * 1000).toISOString(),
          distanceMeters: Math.round(distanceFromStay),
          thresholdMeters: MAX_PHOTO_DISTANCE_METERS,
        });
        continue;
      }
      try {
        const { photoId } = await uploadPhoto(await asset.getUri());
        ids.push(photoId);
        logAutoCrumb('Matched and uploaded photo for stay', {
          createdAt: new Date(createdAt * 1000).toISOString(),
          distanceMeters: Math.round(distanceFromStay),
          photoId,
        });
      } catch (error) {
        console.warn('[AutoCrumb] Matched photo could not be uploaded.', error);
      }
    }
    logAutoCrumb('Automatic photo matching finished', { matchedPhotoCount: ids.length });
    return ids;
  } catch (error) {
    console.warn('Auto crumb photo matching could not read the photo library.', error);
    return [];
  }
}

async function createPrivateCrumb(userId: string, session: AutoCrumbSession, endTime: Date) {
  const actor = actorFor(userId);
  logAutoCrumb('Creating private crumb', {
    stayedMinutes: Math.round((endTime.getTime() - session.startedAt) / 60_000),
    startedAt: new Date(session.startedAt).toISOString(),
    endedAt: endTime.toISOString(),
    latitude: session.latitude,
    longitude: session.longitude,
  });

  let addresses: Location.LocationGeocodedAddress[] = [];
  let geocodeError: string | undefined;
  try {
    addresses = await Location.reverseGeocodeAsync({
      latitude: session.latitude,
      longitude: session.longitude,
    });
  } catch (error) {
    geocodeError = error instanceof Error ? error.message : String(error);
  }

  const address = addresses[0];
  const city = address?.city || address?.subregion || address?.region || 'Unknown place';
  const placeName = address?.name || address?.street || address?.district || city;
  const geocodeSucceeded = Boolean(address?.name || address?.street || address?.city || address?.district);

  logAutoCrumb('Reverse geocode result', {
    addressCount: addresses.length,
    geocodeSucceeded,
    geocodeError: geocodeError ?? null,
    placeName,
    city,
    rawAddress: address
      ? {
          name: address.name ?? null,
          street: address.street ?? null,
          district: address.district ?? null,
          city: address.city ?? null,
          subregion: address.subregion ?? null,
          region: address.region ?? null,
          postalCode: address.postalCode ?? null,
          country: address.country ?? null,
        }
      : null,
  });

  const photoIds = await matchingPhotos(session, endTime);
  const crumbId = await api.crumbs.create(actor, {
    placeName,
    city,
    visitedAt: new Date(session.startedAt),
    note: null,
    audience: 'private',
    photoIds,
    latitude: session.latitude,
    longitude: session.longitude,
  });
  logAutoCrumb('Private crumb created', {
    crumbId,
    placeName,
    city,
    photoCount: photoIds.length,
    geocodeSucceeded,
  });

  try {
    const preferences = await api.preferences.get(actor, userId);
    if (preferences?.notifications === false) {
      logAutoCrumb('Skipping notification: account notifications preference is off');
    } else {
      await notifyAutoCrumbCreated({ crumbId, placeName, city });
    }
  } catch (error) {
    console.warn('[AutoCrumb] Could not decide whether to notify.', error);
    await notifyAutoCrumbCreated({ crumbId, placeName, city });
  }

  return crumbId;
}

async function readSession(): Promise<AutoCrumbSession | null> {
  if (!sessionFile.exists) return null;
  try {
    return (await sessionFile.json()) as AutoCrumbSession;
  } catch {
    return null;
  }
}

async function saveSession(session: AutoCrumbSession | null) {
  if (session === null) {
    if (sessionFile.exists) sessionFile.delete();
    return;
  }
  if (!sessionFile.exists) sessionFile.create({ intermediates: true });
  await sessionFile.write(JSON.stringify(session));
}

const processAutoCrumbLocations = async ({
  data,
  error,
}: TaskManager.TaskManagerTaskBody<{ locations: Location.LocationObject[] }>) => {
  if (error) {
    console.warn('[AutoCrumb] Location task error', error);
    return;
  }
  if (!data?.locations?.length) {
    logAutoCrumb('Task ran with no location updates');
    await requestDiagnosticLocationRetry('empty location batch');
    return;
  }

  const sortedLocations = [...data.locations].sort(
    (a, b) => locationTimestamp(a) - locationTimestamp(b),
  );
  const firstTimestamp = locationTimestamp(sortedLocations[0]);
  const lastTimestamp = locationTimestamp(sortedLocations[sortedLocations.length - 1]);
  let hopMetersTotal = 0;
  for (let index = 1; index < sortedLocations.length; index += 1) {
    hopMetersTotal += distanceMeters(sortedLocations[index - 1].coords, sortedLocations[index].coords);
  }

  logAutoCrumb('Received location batch', {
    count: sortedLocations.length,
    platform: Platform.OS,
    firstTimestamp: new Date(firstTimestamp).toISOString(),
    lastTimestamp: new Date(lastTimestamp).toISOString(),
    spanMinutes: Math.round((lastTimestamp - firstTimestamp) / 60_000),
    totalPathMeters: Math.round(hopMetersTotal),
  });

  const userId = getCurrentUserId();
  if (!userId) {
    logAutoCrumb('Skipping batch: no signed-in user');
    return;
  }
  const config = await getAutoCrumbConfig();
  if (!config.enabled) {
    logAutoCrumb('Skipping batch: automatic crumbs are disabled');
    return;
  }

  const dwellMinutes = config.stayMinutes;
  const dwellMs = dwellMinutes * 60_000;
  const zones = config.zones;
  let session = await readSession();
  let crumbsCreatedThisBatch = 0;
  let skippedCreatesThisBatch = 0;

  logAutoCrumb('Batch config', {
    stayMinutes: dwellMinutes,
    excludedZoneCount: zones.length,
    existingSession: session
      ? {
          startedAt: new Date(session.startedAt).toISOString(),
          latitude: session.latitude,
          longitude: session.longitude,
          created: session.created,
        }
      : null,
  });

  const maybeCreateCrumb = async (activeSession: AutoCrumbSession, endTime: Date, reason: string) => {
    if (crumbsCreatedThisBatch >= MAX_CRUMBS_PER_BATCH) {
      skippedCreatesThisBatch += 1;
      logAutoCrumb('Skipping crumb create: batch already created its max', {
        reason,
        maxCrumbsPerBatch: MAX_CRUMBS_PER_BATCH,
        crumbsCreatedThisBatch,
        skippedCreatesThisBatch,
        stayedMinutes: Math.round((endTime.getTime() - activeSession.startedAt) / 60_000),
      });
      return false;
    }
    if (activeSession.created) {
      skippedCreatesThisBatch += 1;
      logAutoCrumb('Skipping crumb create: this stay session already created a crumb', {
        reason,
        startedAt: new Date(activeSession.startedAt).toISOString(),
      });
      return false;
    }

    await createPrivateCrumb(userId, activeSession, endTime);
    crumbsCreatedThisBatch += 1;
    return true;
  };

  for (let index = 0; index < sortedLocations.length; index += 1) {
    const update = sortedLocations[index];
    const position = update.coords;
    const timestamp = locationTimestamp(update);
    logAutoCrumb('Checking location ping', {
      index,
      timestamp: new Date(timestamp).toISOString(),
      latitude: position.latitude,
      longitude: position.longitude,
      accuracyMeters: position.accuracy,
    });
    // Expo exposes the horizontal uncertainty radius as `accuracy` in meters.
    // Ignore missing or poor fixes so a cell-tower jump cannot start/end a stay
    // or place a private crumb at an unreliable coordinate.
    if (position.accuracy == null || position.accuracy > MAX_LOCATION_ACCURACY_METERS) {
      logAutoCrumb('Ignoring ping: accuracy is missing or worse than threshold', {
        accuracyMeters: position.accuracy,
        thresholdMeters: MAX_LOCATION_ACCURACY_METERS,
      });
      await requestDiagnosticLocationRetry('missing or poor accuracy');
      continue;
    }
    const excludedZone = zones.find((zone) => distanceMeters(position, zone) <= zone.radiusMeters);
    const excluded = Boolean(excludedZone);
    if (excluded) {
      logAutoCrumb('Ping is inside excluded zone', { zone: excludedZone?.name });
      // Treat entering an excluded zone as leaving the current stay. Finalize
      // it before discarding the session so photo matching covers the full stay.
      if (session && timestamp - session.startedAt >= dwellMs) {
        await maybeCreateCrumb(session, new Date(timestamp), 'excluded-zone entry');
      } else if (session) {
        logAutoCrumb('Discarding stay on excluded-zone entry: stay was below threshold', {
          stayedMinutes: Math.round((timestamp - session.startedAt) / 60_000),
          requiredMinutes: dwellMinutes,
        });
      }
      session = null;
      await saveSession(null);
      continue;
    }

    const distanceFromSession = session ? distanceMeters(position, session) : null;
    if (session && distanceFromSession! > DEPARTURE_DISTANCE_METERS) {
      const stayedMs = timestamp - session.startedAt;
      logAutoCrumb('Departure detected', {
        distanceFromStayMeters: Math.round(distanceFromSession!),
        departureThresholdMeters: DEPARTURE_DISTANCE_METERS,
        stayedMinutes: Math.round(stayedMs / 60_000),
        requiredMinutes: dwellMinutes,
      });
      if (stayedMs >= dwellMs) {
        await maybeCreateCrumb(session, new Date(timestamp), 'departure');
      } else {
        logAutoCrumb('No crumb created: stay was below threshold');
      }
      session = null;
    }

    if (!session) {
      session = {
        startedAt: timestamp,
        latitude: position.latitude,
        longitude: position.longitude,
        created: false,
      };
      await saveSession(session);
      logAutoCrumb('Started stay session', {
        timestamp: new Date(timestamp).toISOString(),
        latitude: position.latitude,
        longitude: position.longitude,
      });
      continue;
    }

    // Keep the stay open until the user leaves. This lets photo matching use
    // the complete visit window rather than stopping at the dwell threshold.
    logAutoCrumb('Stay continues', {
      stayedMinutes: Math.round((timestamp - session.startedAt) / 60_000),
      distanceFromStayMeters: Math.round(distanceFromSession ?? 0),
    });
  }

  logAutoCrumb('Batch finished', {
    crumbsCreatedThisBatch,
    skippedCreatesThisBatch,
    maxCrumbsPerBatch: MAX_CRUMBS_PER_BATCH,
    sessionOpen: Boolean(session),
  });
};

if (Platform.OS !== 'web') TaskManager.defineTask(AUTO_CRUMB_TASK, processAutoCrumbLocations);
