import { api } from '@/models/api/client';
import { emptyPhoto, resolvePhoto, resolvePhotos } from '@/models/photos';
import type { Audience, DayLog, Friend, Photo, Stop } from '@/models/types';

import { currentActor, dateKey, resolveStop, useCurrentUserId } from './shared';
import { useAsync } from './useAsync';

export type MapCrumb = {
  id: string;
  placeName: string;
  city: string;
  latitude: number;
  longitude: number;
  visitedAt: Date;
  photo?: Photo;
};

export type PinDetails = {
  pin: MapCrumb & { note: string | null; photoIds: string[] };
  date: Date;
  stops: Stop[];
};

export type FriendMapCrumb = MapCrumb & { friendId: string; friendName: string; avatar: Photo };

export type WeeklyCrumb = Omit<MapCrumb, 'latitude' | 'longitude'> & {
  latitude: number | null;
  longitude: number | null;
  photo?: Photo;
};

export type SharedCrumbDetails = {
  friend: Friend;
  crumb: {
    id: string;
    placeName: string;
    city: string;
    visitedAt: Date;
    note: string | null;
    photo: Photo;
  };
  date: Date;
  stops: Stop[];
};

export type OwnCrumbDetails = {
  crumb: { id: string; placeName: string; city: string; visitedAt: Date; note: string | null; audience: Audience; photo: Photo };
  date: Date;
  stops: Stop[];
};

/** A selected map crumb and the other crumbs logged on the same day. */
export function usePinDetails(crumbId: string) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<PinDetails | null> => {
    if (!userId || !crumbId) return null;
    const actor = currentActor();
    const crumb = (await api.crumbs.list(actor, userId)).find((item) => item.id === crumbId);
    if (!crumb || crumb.latitude == null || crumb.longitude == null) return null;

    const pin: PinDetails['pin'] = {
      id: crumb.id,
      placeName: crumb.placeName,
      city: crumb.city,
      latitude: crumb.latitude,
      longitude: crumb.longitude,
      visitedAt: crumb.visitedAt,
      note: crumb.note,
      photoIds: crumb.photoIds,
    };
    const date = new Date(crumb.visitedAt);
    const day = await api.crumbs.day(actor, userId, dateKey(crumb.visitedAt));
    const stops = await Promise.all((day?.stops ?? []).map((stop) => resolveStop(stop, { withPhotos: true })));

    return { pin, date, stops };
  }, [userId, crumbId]);
}

function weekBounds(now: Date) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(end);
  start.setDate(start.getDate() - 6);
  const keys: string[] = [];
  for (const day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) keys.push(dateKey(day));
  return { start, end, keys };
}

/** Crumbs from the current rolling seven-day window, each with its first attached image. */
export function useWeeklyCrumbs(targetUserId?: string, now = new Date()) {
  const userId = useCurrentUserId();
  const ownerId = targetUserId ?? userId;
  const todayKey = dateKey(now);
  return useAsync(async (): Promise<WeeklyCrumb[]> => {
    const actor = currentActor();
    const { keys } = weekBounds(now);
    const rows = await api.crumbs.list(actor, ownerId);
    const grouped = new Map<string, (typeof rows)[number][]>();
    for (const crumb of rows) {
      const key = dateKey(crumb.visitedAt);
      if (keys.includes(key)) grouped.set(key, [...(grouped.get(key) ?? []), crumb]);
    }
    const days = await Promise.all([...grouped.keys()].map((key) => api.crumbs.day(actor, ownerId, key)));
    const photoByCrumb = new Map<string, Photo>();
    for (const day of days) {
      for (const stop of day?.stops ?? []) {
        if (stop.photo) photoByCrumb.set(stop.id, await resolvePhoto(stop.photo.storagePath));
      }
    }
    return [...grouped.values()].flat().sort((a, b) => a.visitedAt.getTime() - b.visitedAt.getTime()).map((crumb) => ({
      id: crumb.id,
      placeName: crumb.placeName,
      city: crumb.city,
      latitude: crumb.latitude ?? null,
      longitude: crumb.longitude ?? null,
      visitedAt: crumb.visitedAt,
      photo: photoByCrumb.get(crumb.id),
    }));
  }, [userId, ownerId, todayKey]);
}

/** The current user's crumbs that have map coordinates, newest first. */
export function useMyCrumbs(enabled = true) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<MapCrumb[]> => {
    if (!enabled) return [];
    const actor = currentActor();
    const crumbs = await api.crumbs.list(actor, userId);
    const located = crumbs
      .filter((c) => c.latitude != null && c.longitude != null)
      .sort((a, b) => b.visitedAt.getTime() - a.visitedAt.getTime());
    const keys = [...new Set(located.map((crumb) => dateKey(crumb.visitedAt)))];
    const days = await Promise.all(keys.map((key) => api.crumbs.day(actor, userId, key)));
    const photoByCrumb = new Map<string, Photo>();
    await Promise.all(days.flatMap((day) => (day?.stops ?? []).map(async (stop) => {
      if (stop.photo) photoByCrumb.set(stop.id, await resolvePhoto(stop.photo.storagePath));
    })));
    return located.map((c) => ({
        id: c.id,
        placeName: c.placeName,
        city: c.city,
        latitude: c.latitude as number,
        longitude: c.longitude as number,
        visitedAt: c.visitedAt,
        photo: photoByCrumb.get(c.id) ?? emptyPhoto,
      }));
  }, [userId, enabled]);
}

/** Shared, geolocated crumbs from accepted friends, newest first. */
export function useFriendsMapCrumbs(friendId?: string, enabled = true) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<FriendMapCrumb[]> => {
    if (!userId || !enabled) return [];
    const actor = currentActor();
    const friends = friendId
      ? await (async () => {
          const profile = (await api.users.get(actor, friendId))?.profile;
          return [{ id: friendId, name: profile?.name ?? friendId, avatarPath: profile?.avatarPath ?? null }];
        })()
      : (await api.friends.list(actor, userId)).map((friend) => ({
          id: friend.id,
          name: friend.name,
          avatarPath: friend.avatarPath,
        }));
    const avatars = new Map(
      await Promise.all(friends.map(async (friend) => [friend.id, await resolvePhoto(friend.avatarPath)] as const)),
    );
    const rows = await Promise.all(
      friends.map(async (friend) =>
        (await api.crumbs.list(actor, friend.id))
          .filter((crumb) => crumb.latitude != null && crumb.longitude != null)
          .map((crumb) => ({
            id: crumb.id,
            friendId: friend.id,
            friendName: friend.name,
            avatar: avatars.get(friend.id) ?? emptyPhoto,
            placeName: crumb.placeName,
            city: crumb.city,
            latitude: crumb.latitude as number,
            longitude: crumb.longitude as number,
            visitedAt: crumb.visitedAt,
          }))),
    );
    return rows.flat().sort((a, b) => b.visitedAt.getTime() - a.visitedAt.getTime());
  }, [userId, friendId ?? 'all', enabled]);
}

/** A crumb owned by the signed-in user, with its note and other stops that day. */
export function useCrumbDetails(crumbId: string) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<OwnCrumbDetails | null> => {
    if (!userId || !crumbId) return null;
    const actor = currentActor();
    const crumbs = await api.crumbs.list(actor, userId);
    const crumb = crumbs.find((item) => item.id === crumbId);
    if (!crumb) return null;
    const date = new Date(crumb.visitedAt);
    const day = await api.crumbs.day(actor, userId, dateKey(date));
    const stops = await Promise.all((day?.stops ?? []).map((stop) => resolveStop(stop)));
    const selectedStop = day?.stops.find((stop) => stop.id === crumb.id);
    return {
      crumb: {
        id: crumb.id,
        placeName: crumb.placeName,
        city: crumb.city,
        visitedAt: crumb.visitedAt,
        note: crumb.note,
        audience: crumb.audience,
        photo: selectedStop?.photo ? await resolvePhoto(selectedStop.photo.storagePath) : { source: null },
      },
      date,
      stops: stops.filter((stop) => stop.id !== crumb.id),
    };
  }, [userId, crumbId]);
}

/** A shared crumb and only the other friend-visible crumbs logged that day. */
export function useSharedCrumbDetails(friendId: string, crumbId: string) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<SharedCrumbDetails | null> => {
    if (!userId || !friendId || !crumbId) return null;

    const actor = currentActor();
    const [status, user] = await Promise.all([
      api.friends.status(actor, friendId),
      api.users.get(actor, friendId),
    ]);
    if (status.kind !== 'accepted' || !user) return null;

    const visibleCrumbs = await api.crumbs.list(actor, friendId);
    const crumb = visibleCrumbs.find((item) => item.id === crumbId);
    if (!crumb) return null;

    const date = new Date(crumb.visitedAt);
    const day = await api.crumbs.day(actor, friendId, dateKey(crumb.visitedAt));
    // A friend's stops don't carry who-can-see-it info.
    const stops = await Promise.all((day?.stops ?? []).map((stop) => resolveStop(stop, { audience: false })));
    const selectedStop = day?.stops.find((stop) => stop.id === crumb.id);

    return {
      friend: {
        id: user.profile.id,
        name: user.profile.name,
        handle: user.profile.handle,
        bio: user.profile.bio,
        avatar: await resolvePhoto(user.profile.avatarPath),
      },
      crumb: {
        id: crumb.id,
        placeName: crumb.placeName,
        city: crumb.city,
        visitedAt: crumb.visitedAt,
        note: crumb.note,
        photo: selectedStop?.photo ? await resolvePhoto(selectedStop.photo.storagePath) : { source: null },
      },
      date,
      stops: stops.filter((stop) => stop.id !== crumb.id),
    };
  }, [userId, friendId, crumbId]);
}

export function useLoggedDays(year: number, month: number) {
  const userId = useCurrentUserId();
  return useAsync(() => api.crumbs.daysForMonth(currentActor(), userId, year, month), [userId, year, month]);
}

/** Friend-visible dates for a year, grouped for the profile year calendar. */
export function useSharedDaysByMonth(friendId: string, year: number) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<Partial<Record<number, number[]>>> => {
    if (!userId || !friendId) return {};
    const days: Partial<Record<number, number[]>> = {};
    const crumbs = await api.crumbs.list(currentActor(), friendId);
    for (const crumb of crumbs) {
      if (crumb.visitedAt.getFullYear() !== year) continue;
      const month = crumb.visitedAt.getMonth();
      const monthDays = days[month] ?? (days[month] = []);
      if (!monthDays.includes(crumb.visitedAt.getDate())) monthDays.push(crumb.visitedAt.getDate());
    }
    Object.values(days).forEach((monthDays) => monthDays?.sort((a, b) => a - b));
    return days;
  }, [userId, friendId, year]);
}

/** A friend's selected day, with only crumbs the API permits this actor to see. */
export function useSharedDayLog(friendId: string, date: Date) {
  const key = dateKey(date);
  const userId = useCurrentUserId();
  return useAsync(() => api.crumbs.day(currentActor(), friendId, key), [userId, friendId, key]);
}

export function useDayLog(date: Date) {
  const key = dateKey(date);
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<DayLog | null> => {
    const day = await api.crumbs.day(currentActor(), userId, key);
    if (!day) return null;
    return {
      date,
      location: day.location,
      stops: await Promise.all(day.stops.map((stop) => resolveStop(stop))),
      photos: await resolvePhotos(day.photos.map((photo) => photo.storagePath)),
      note: day.note ?? '',
      audience: day.audience,
    };
  }, [key, userId]);
}

export function createCrumb(input: {
  placeName: string;
  city: string;
  visitedAt: Date;
  note: string | null;
  audience: Audience;
  photoIds?: string[];
  latitude?: number | null;
  longitude?: number | null;
}) {
  return api.crumbs.create(currentActor(), input);
}

export function setCrumbAudience(crumbId: string, audience: Audience) {
  return api.crumbs.setAudience(currentActor(), crumbId, audience);
}

export function updateCrumb(
  crumbId: string,
  patch: { placeName?: string; city?: string; note?: string | null; photoIds?: string[]; latitude?: number | null; longitude?: number | null },
) {
  return api.crumbs.update(currentActor(), crumbId, patch);
}

export function deleteCrumb(crumbId: string) {
  return api.crumbs.remove(currentActor(), crumbId);
}
