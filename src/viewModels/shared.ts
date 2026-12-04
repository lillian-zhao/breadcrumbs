import { getCurrentUserId, useAuthUser } from '@/models/api/auth';
import { api } from '@/models/api/client';
import type { Crumb as CrumbRecord, DayStop } from '@/models/api';
import { resolvePhoto, resolvePhotos } from '@/models/photos';
import type { Stop, User } from '@/models/types';

export type Actor = { userId: string };

/** The currently signed-in actor. Falls back to an empty id when signed out. */
export function currentActor(): Actor {
  return { userId: getCurrentUserId() ?? '' };
}

/** Subscribe to auth changes and return the current signed-in user id. */
export function useCurrentUserId(): string {
  useAuthUser();
  return getCurrentUserId() ?? '';
}

/** YYYY-MM-DD in the device's timezone, matching how the API groups crumbs into days. */
export function dateKey(date: Date) {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

export function randomItem<T>(items: T[]): T | undefined {
  return items.length ? items[Math.floor(Math.random() * items.length)] : undefined;
}

export async function loadUser(actor: Actor, userId: string): Promise<User | null> {
  const result = await api.users.get(actor, userId);
  if (!result) return null;
  const { profile, stats } = result;
  return {
    id: profile.id,
    name: profile.name,
    handle: profile.handle,
    bio: profile.bio,
    avatar: await resolvePhoto(profile.avatarPath),
    daysLogged: stats.daysLogged,
    friendCount: stats.friendCount,
  };
}

/** Turn an API day stop into the app's Stop. `withPhotos` also resolves every attached photo. */
export async function resolveStop(stop: DayStop, options: { audience?: boolean; withPhotos?: boolean } = {}): Promise<Stop> {
  const { audience = true, withPhotos = false } = options;
  return {
    id: stop.id,
    name: stop.name,
    time: stop.time.toLowerCase(),
    city: stop.city,
    photoCount: stop.photoCount,
    ...(audience ? { audience: stop.audience } : null),
    photo: stop.photo ? await resolvePhoto(stop.photo.storagePath) : undefined,
    ...(withPhotos ? { photos: await resolvePhotos(stop.photos.map((photo) => photo.storagePath)) } : null),
  };
}

/** Storage paths of the photos attached to each of `crumbs`, keyed by crumb id. */
export async function loadPhotoPathsByCrumb(
  actor: Actor,
  ownerId: string,
  crumbs: Pick<CrumbRecord, 'visitedAt'>[],
): Promise<Map<string, string[]>> {
  const dayKeys = [...new Set(crumbs.map((crumb) => dateKey(crumb.visitedAt)))];
  const days = await Promise.all(dayKeys.map((key) => api.crumbs.day(actor, ownerId, key)));
  const photoPathsByCrumb = new Map<string, string[]>();
  for (const day of days) {
    for (const stop of day?.stops ?? []) {
      const paths = stop.photos.map((photo) => photo.storagePath).filter((path): path is string => Boolean(path));
      if (paths.length) photoPathsByCrumb.set(stop.id, paths);
    }
  }
  return photoPathsByCrumb;
}
