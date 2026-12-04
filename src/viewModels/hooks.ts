import { getCurrentUserId, useAuthUser } from '@/api/auth';
import { api } from '@/api/client';
import type { Audience, FriendshipState, Preferences } from '@/api';
import { useAsync } from '@/hooks/useAsync';

import { resolvePhoto, resolvePhotos } from './photos';
import type {
  Album,
  DayLog,
  Friend,
  FriendActivity,
  GallerySection,
  Highlight,
  LinkedAccount,
  Photo,
  SavedPlace,
  Stop,
  User,
} from './types';

type Actor = { userId: string };

/** The currently signed-in actor. Falls back to an empty id when signed out. */
function currentActor(): Actor {
  return { userId: getCurrentUserId() ?? '' };
}

/** Subscribe to auth changes and return the current signed-in user id. */
function useCurrentUserId(): string {
  useAuthUser();
  return getCurrentUserId() ?? '';
}

/** YYYY-MM-DD in the device's timezone, matching how the API groups crumbs into days. */
export function dateKey(date: Date) {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

async function loadUser(actor: Actor, userId: string): Promise<User | null> {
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

export function useCurrentUser() {
  const userId = useCurrentUserId();
  return useAsync(() => loadUser(currentActor(), userId), [userId]);
}

export function useFriendProfile(friendId: string) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<{ friend: Friend | null; status: FriendshipState }> => {
    const [friend, status] = await Promise.all([
      loadUser(currentActor(), friendId),
      api.friends.status(currentActor(), friendId),
    ]);
    return { friend, status };
  }, [friendId, userId]);
}

export function usePeopleSearch(query: string) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<Friend[]> => {
    const results = await api.users.search(currentActor(), query);
    return Promise.all(
      results.map(async (user) => ({
        id: user.id,
        name: user.name,
        handle: user.handle,
        bio: user.bio,
        avatar: await resolvePhoto(user.avatarPath),
      })),
    );
  }, [userId, query]);
}

async function loadFriends(actor: Actor): Promise<FriendActivity[]> {
  const friends = await api.friends.list(actor, actor.userId);
  return Promise.all(
    friends.map(async (friend) => ({
      id: friend.id,
      name: friend.name,
      handle: friend.handle,
      avatar: await resolvePhoto(friend.avatarPath),
      places: friend.places,
      newPlaces: friend.newPlaces,
    })),
  );
}

export function useFriends() {
  const userId = useCurrentUserId();
  return useAsync(() => loadFriends(currentActor()), [userId]);
}

export function useHighlights() {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<Highlight[]> => {
    const actor = currentActor();
    const [highlights, friends] = await Promise.all([
      api.friends.highlights(actor, actor.userId),
      api.friends.list(actor, actor.userId),
    ]);
    return Promise.all(
      highlights.map(async (highlight) => ({
        id: highlight.id,
        friendId: highlight.friendId,
        friendName: friends.find((friend) => friend.id === highlight.friendId)?.name ?? highlight.friendId,
        tag: highlight.tag,
        date: highlight.date,
        photo: await resolvePhoto(highlight.photo?.storagePath),
      })),
    );
  }, [userId]);
}

export function useRecentPhotos(limit = 4) {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<Photo[]> => {
    const photos = await api.crumbs.recentPhotos(currentActor(), userId, limit);
    return resolvePhotos(photos.map((photo) => photo.storagePath));
  }, [userId, limit]);
}

export type MapCrumb = {
  id: string;
  placeName: string;
  city: string;
  latitude: number;
  longitude: number;
  visitedAt: Date;
};

export type PinDetails = {
  pin: MapCrumb & { note: string | null; photoIds: string[] };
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
    const stops: Stop[] = await Promise.all(
      (day?.stops ?? []).map(async (stop) => ({
        id: stop.id,
        name: stop.name,
        time: stop.time.toLowerCase(),
        city: stop.city,
        photoCount: stop.photoCount,
        audience: stop.audience,
        photo: stop.photo ? await resolvePhoto(stop.photo.storagePath) : undefined,
        photos: await resolvePhotos(stop.photos.map((photo) => photo.storagePath)),
      })),
    );

    return { pin, date, stops };
  }, [userId, crumbId]);
}

export type FriendMapCrumb = MapCrumb & { friendId: string; friendName: string };

export type WeeklyCrumb = Omit<MapCrumb, 'latitude' | 'longitude'> & {
  latitude: number | null;
  longitude: number | null;
  photo?: Photo;
};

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
    const crumbs = await api.crumbs.list(currentActor(), userId);
    return crumbs
      .filter((c) => c.latitude != null && c.longitude != null)
      .sort((a, b) => b.visitedAt.getTime() - a.visitedAt.getTime())
      .map((c) => ({
        id: c.id,
        placeName: c.placeName,
        city: c.city,
        latitude: c.latitude as number,
        longitude: c.longitude as number,
        visitedAt: c.visitedAt,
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
      ? [{ id: friendId, name: (await api.users.get(actor, friendId))?.profile.name ?? friendId }]
      : await api.friends.list(actor, userId);
    const rows = await Promise.all(
      friends.map(async (friend) =>
        (await api.crumbs.list(actor, friend.id))
          .filter((crumb) => crumb.latitude != null && crumb.longitude != null)
          .map((crumb) => ({
            id: crumb.id,
            friendId: friend.id,
            friendName: friend.name,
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
    const stops: Stop[] = await Promise.all((day?.stops ?? []).map(async (stop) => ({
      id: stop.id,
      name: stop.name,
      time: stop.time.toLowerCase(),
      city: stop.city,
      photoCount: stop.photoCount,
      audience: stop.audience,
      photo: stop.photo ? await resolvePhoto(stop.photo.storagePath) : undefined,
    })));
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
    const stops: Stop[] = await Promise.all(
      (day?.stops ?? []).map(async (stop) => ({
        id: stop.id,
        name: stop.name,
        time: stop.time.toLowerCase(),
        city: stop.city,
        photoCount: stop.photoCount,
        photo: stop.photo ? await resolvePhoto(stop.photo.storagePath) : undefined,
      })),
    );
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
      stops: await Promise.all(
        day.stops.map(async (stop) => ({
          id: stop.id,
          name: stop.name,
          time: stop.time.toLowerCase(),
          city: stop.city,
          photoCount: stop.photoCount,
          audience: stop.audience,
          photo: stop.photo ? await resolvePhoto(stop.photo.storagePath) : undefined,
        })),
      ),
      photos: await resolvePhotos(day.photos.map((photo) => photo.storagePath)),
      note: day.note ?? '',
      audience: day.audience,
    };
  }, [key, userId]);
}

export function useSavedPlaces() {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<SavedPlace[]> => {
    const actor = currentActor();
    const places = await api.places.saved(actor, userId);
    const locationPlaces = places.filter((place) => place.category === 'Location' && place.city);
    const crumbs = locationPlaces.length ? await api.crumbs.list(actor, userId) : [];
    const locationCrumbs = new Map(locationPlaces.map((place) => [
      place.id,
      crumbs.filter((crumb) => crumb.placeName === place.name && crumb.city === place.city),
    ]));
    const dayKeys = [...new Set([...locationCrumbs.values()].flat().map((crumb) => dateKey(crumb.visitedAt)))];
    const days = await Promise.all(dayKeys.map((key) => api.crumbs.day(actor, userId, key)));
    const photoPathsByCrumb = new Map<string, string[]>();
    for (const day of days) {
      for (const stop of day?.stops ?? []) {
        const paths = stop.photos.map((photo) => photo.storagePath).filter((path): path is string => Boolean(path));
        if (paths.length) photoPathsByCrumb.set(stop.id, paths);
      }
    }
    return Promise.all(places.map(async (place) => {
      const locationPhotos = (locationCrumbs.get(place.id) ?? []).flatMap((crumb) => photoPathsByCrumb.get(crumb.id) ?? []);
      const photoPath = place.category === 'Location' && locationPhotos.length
        ? locationPhotos[Math.floor(Math.random() * locationPhotos.length)]
        : place.photoPath;
      return {
        id: place.id,
        name: place.name,
        city: place.city,
        category: place.category,
        price: place.price,
        photo: await resolvePhoto(photoPath),
      };
    }));
  }, [userId]);
}

export type BookmarkedLocation = SavedPlace & {
  crumbs: {
    id: string;
    visitedAt: Date;
    note: string | null;
    photoCount: number;
    latitude: number | null;
    longitude: number | null;
  }[];
};

export function savedLocationRouteKey(name: string, city: string) {
  return `${name}-${city}`
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function useBookmarkedLocations() {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<BookmarkedLocation[]> => {
    const actor = currentActor();
    const [saved, crumbs] = await Promise.all([
      api.places.saved(actor, userId),
      api.crumbs.list(actor, userId),
    ]);
    const locations = saved.filter((place) => place.category === 'Location' && place.city);
    const crumbsByLocation = new Map(locations.map((place) => [
      place.id,
      crumbs.filter((crumb) => crumb.placeName === place.name && crumb.city === place.city),
    ]));
    const dayKeys = [...new Set([...crumbsByLocation.values()].flat().map((crumb) => dateKey(crumb.visitedAt)))];
    const days = await Promise.all(dayKeys.map((key) => api.crumbs.day(actor, userId, key)));
    const photoPathsByCrumb = new Map<string, string[]>();
    for (const day of days) {
      for (const stop of day?.stops ?? []) {
        const paths = stop.photos.map((photo) => photo.storagePath).filter((path): path is string => Boolean(path));
        if (paths.length) photoPathsByCrumb.set(stop.id, paths);
      }
    }
    return Promise.all(locations.map(async (place) => {
      const photoPaths = (crumbsByLocation.get(place.id) ?? []).flatMap((crumb) => photoPathsByCrumb.get(crumb.id) ?? []);
      const photoPath = photoPaths.length ? photoPaths[Math.floor(Math.random() * photoPaths.length)] : place.photoPath;
      return {
        id: place.id,
        name: place.name,
        city: place.city,
        category: place.category,
        price: place.price,
        photo: await resolvePhoto(photoPath),
        crumbs: (crumbsByLocation.get(place.id) ?? [])
          .sort((a, b) => b.visitedAt.getTime() - a.visitedAt.getTime())
          .map((crumb) => ({
            id: crumb.id,
            visitedAt: crumb.visitedAt,
            note: crumb.note,
            photoCount: crumb.photoIds.length,
            latitude: crumb.latitude ?? null,
            longitude: crumb.longitude ?? null,
          })),
      };
    }));
  }, [userId]);
}

export type FriendSavedPlace = SavedPlace & {
  crumbs: { id: string; visitedAt: Date; note: string | null; photoCount: number }[];
};

async function loadFriendSavedPlaces(actor: Actor, friendId: string): Promise<FriendSavedPlace[]> {
  const [saved, crumbs] = await Promise.all([
    api.places.saved(actor, friendId),
    api.crumbs.list(actor, friendId),
  ]);
  const matchingCrumbs = new Map(saved.map((place) => [
    place.id,
    crumbs.filter((crumb) => crumb.placeName === place.name && (!place.city || crumb.city === place.city)),
  ]));
  const dayKeys = [...new Set([...matchingCrumbs.values()].flat().map((crumb) => dateKey(crumb.visitedAt)))];
  const days = await Promise.all(dayKeys.map((key) => api.crumbs.day(actor, friendId, key)));
  const photoPathsByCrumb = new Map<string, string[]>();
  for (const day of days) {
    for (const stop of day?.stops ?? []) {
      const paths = stop.photos.map((photo) => photo.storagePath).filter((path): path is string => Boolean(path));
      if (paths.length) photoPathsByCrumb.set(stop.id, paths);
    }
  }
  return Promise.all(saved.map(async (place) => {
    const visits = matchingCrumbs.get(place.id) ?? [];
    const sharedPhotos = visits.flatMap((crumb) => photoPathsByCrumb.get(crumb.id) ?? []);
    const photoPath = sharedPhotos.length ? sharedPhotos[Math.floor(Math.random() * sharedPhotos.length)] : null;
    return {
      id: place.id,
      name: place.name,
      city: place.city,
      category: place.category,
      price: place.price,
      photo: await resolvePhoto(photoPath),
      crumbs: (place.category === 'Location' ? visits : [])
        .sort((a, b) => b.visitedAt.getTime() - a.visitedAt.getTime())
        .map((crumb) => ({
          id: crumb.id,
          visitedAt: crumb.visitedAt,
          note: crumb.note,
          photoCount: crumb.photoIds.length,
        })),
    };
  }));
}

/** A friend's saved places and only the crumbs they shared with the current user. */
export function useFriendSavedPlaces(friendId: string, enabled = true) {
  const userId = useCurrentUserId();
  return useAsync(() => !friendId || !enabled ? Promise.resolve([]) : loadFriendSavedPlaces(currentActor(), friendId), [userId, friendId, enabled]);
}

export type FriendBookmarkedLocation = FriendSavedPlace & { friendId: string; friendName: string };

/** Friends' bookmarked locations that have at least one shared crumb. */
export function useFriendsBookmarkedLocations() {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<FriendBookmarkedLocation[]> => {
    const actor = currentActor();
    const friends = await api.friends.list(actor, userId);
    const placesByFriend = await Promise.all(friends.map(async (friend) => ({
      friend,
      places: await loadFriendSavedPlaces(actor, friend.id),
    })));
    return placesByFriend.flatMap(({ friend, places }) => places
      .filter((place) => place.category === 'Location' && place.city && place.crumbs.length > 0)
      .map((place) => ({ ...place, friendId: friend.id, friendName: friend.name })));
  }, [userId]);
}

export function useAlbums() {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<Album[]> => {
    const albums = await api.gallery.albums(currentActor(), userId);
    return Promise.all(
      albums.map(async (album) => ({
        id: album.id,
        title: album.title,
        photoCount: album.photoCount,
        cover: await resolvePhoto(album.coverPhotoPath),
      })),
    );
  }, [userId]);
}

export function useGallerySections() {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<GallerySection[]> => {
    const sections = await api.gallery.sections(currentActor(), userId);
    return Promise.all(
      sections.map(async (section) => ({
        id: section.id,
        place: section.place,
        photos: await resolvePhotos(section.photos.map((photo) => photo.storagePath)),
      })),
    );
  }, [userId]);
}

const defaultPreferences: Preferences = {
  notifications: true,
  locationServices: true,
  weeklyEmail: false,
  darkMode: false,
  autoCrumbsEnabled: false,
};

export function usePreferences() {
  const userId = useCurrentUserId();
  return useAsync(async () => (await api.preferences.get(currentActor(), userId)) ?? defaultPreferences, [userId]);
}

const providers: { id: string; name: string; connectedSubtitle: string; disconnectedSubtitle: string }[] = [
  { id: 'google', name: 'Google', connectedSubtitle: 'Connected · Used for sign in', disconnectedSubtitle: 'Not connected' },
  { id: 'apple', name: 'Apple', connectedSubtitle: 'Connected · Used for sign in', disconnectedSubtitle: 'Not connected' },
  {
    id: 'instagram',
    name: 'Instagram',
    connectedSubtitle: 'Connected · No posts shared',
    disconnectedSubtitle: 'Not connected · No posts shared',
  },
];

export function useLinkedAccounts() {
  const userId = useCurrentUserId();
  return useAsync(async (): Promise<LinkedAccount[]> => {
    const accounts = await api.accounts.list(currentActor(), userId);
    return providers.map((provider) => {
      const connected = accounts.some((account) => account.provider === provider.id && account.connected);
      return {
        id: provider.id,
        name: provider.name,
        subtitle: connected ? provider.connectedSubtitle : provider.disconnectedSubtitle,
        connected,
      };
    });
  }, [userId]);
}

// ---- writes ----

export function updateProfile(patch: { name?: string; handle?: string; bio?: string; avatarPath?: string | null }) {
  return api.users.update(currentActor(), patch);
}

export function updatePreferences(patch: Partial<Preferences>) {
  return api.preferences.update(currentActor(), patch);
}

export function removeSavedPlace(placeId: string) {
  return api.places.remove(currentActor(), placeId);
}

export async function toggleLocationBookmark(input: { name: string; city: string; photoPath?: string | null }) {
  const actor = currentActor();
  const places = await api.places.saved(actor, actor.userId);
  const existing = places.find((place) => place.name === input.name && place.city === input.city);
  if (existing) return api.places.remove(actor, existing.id);
  const id = `loc_${encodeURIComponent(`${input.name.trim().toLowerCase()}_${input.city.trim().toLowerCase()}`)}`;
  return api.places.save(actor, {
    name: input.name,
    city: input.city,
    category: 'Location',
    price: '',
    photoPath: input.photoPath ?? null,
  }, id);
}

export function requestFriend(friendId: string) {
  return api.friends.request(currentActor(), friendId);
}

export function cancelFriendRequest(friendId: string) {
  return api.friends.cancelRequest(currentActor(), friendId);
}

export function acceptFriend(requesterId: string) {
  return api.friends.accept(currentActor(), requesterId);
}

export function unfriend(friendId: string) {
  return api.friends.unfriend(currentActor(), friendId);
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
