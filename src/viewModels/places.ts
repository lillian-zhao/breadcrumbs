import { api } from '@/models/api/client';
import { resolvePhoto } from '@/models/photos';
import type { SavedPlace } from '@/models/types';

import { currentActor, loadPhotoPathsByCrumb, randomItem, useCurrentUserId, type Actor } from './shared';
import { useAsync } from './useAsync';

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

export type FriendSavedPlace = SavedPlace & {
  crumbs: { id: string; visitedAt: Date; note: string | null; photoCount: number }[];
};

export type FriendBookmarkedLocation = FriendSavedPlace & { friendId: string; friendName: string };

/** URL-safe key for a saved location, built from its name and city. */
export function savedLocationRouteKey(name: string, city: string) {
  return `${name}-${city}`
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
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
    const photoPathsByCrumb = await loadPhotoPathsByCrumb(actor, userId, [...locationCrumbs.values()].flat());
    return Promise.all(places.map(async (place) => {
      // Saved locations show a random photo from your crumbs there, if any.
      const locationPhotos = (locationCrumbs.get(place.id) ?? []).flatMap((crumb) => photoPathsByCrumb.get(crumb.id) ?? []);
      const photoPath = (place.category === 'Location' ? randomItem(locationPhotos) : undefined) ?? place.photoPath;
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
    const photoPathsByCrumb = await loadPhotoPathsByCrumb(actor, userId, [...crumbsByLocation.values()].flat());
    return Promise.all(locations.map(async (place) => {
      const photoPaths = (crumbsByLocation.get(place.id) ?? []).flatMap((crumb) => photoPathsByCrumb.get(crumb.id) ?? []);
      return {
        id: place.id,
        name: place.name,
        city: place.city,
        category: place.category,
        price: place.price,
        photo: await resolvePhoto(randomItem(photoPaths) ?? place.photoPath),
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

async function loadFriendSavedPlaces(actor: Actor, friendId: string): Promise<FriendSavedPlace[]> {
  const [saved, crumbs] = await Promise.all([
    api.places.saved(actor, friendId),
    api.crumbs.list(actor, friendId),
  ]);
  const matchingCrumbs = new Map(saved.map((place) => [
    place.id,
    crumbs.filter((crumb) => crumb.placeName === place.name && (!place.city || crumb.city === place.city)),
  ]));
  const photoPathsByCrumb = await loadPhotoPathsByCrumb(actor, friendId, [...matchingCrumbs.values()].flat());
  return Promise.all(saved.map(async (place) => {
    const visits = matchingCrumbs.get(place.id) ?? [];
    const sharedPhotos = visits.flatMap((crumb) => photoPathsByCrumb.get(crumb.id) ?? []);
    return {
      id: place.id,
      name: place.name,
      city: place.city,
      category: place.category,
      price: place.price,
      photo: await resolvePhoto(randomItem(sharedPhotos) ?? null),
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
  return useAsync(
    () => (!friendId || !enabled ? Promise.resolve([]) : loadFriendSavedPlaces(currentActor(), friendId)),
    [userId, friendId, enabled],
  );
}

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

export function removeSavedPlace(placeId: string) {
  return api.places.remove(currentActor(), placeId);
}

/** Save a location to your bookmarks, or remove it if it's already saved. */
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
