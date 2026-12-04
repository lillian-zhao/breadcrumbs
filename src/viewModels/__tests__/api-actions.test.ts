import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { createApi, PermissionDeniedError, type DayStop } from '@/models/api';
import { MemoryStore } from '@/models/api/testing/memory-store';
import { createCrumb, deleteCrumb, setCrumbAudience, updateCrumb } from '@/viewModels/crumbs';
import { acceptFriend, cancelFriendRequest, requestFriend, unfriend } from '@/viewModels/friends';
import { removeSavedPlace, savedLocationRouteKey, toggleLocationBookmark } from '@/viewModels/places';
import { updatePreferences } from '@/viewModels/settings';
import { currentActor, dateKey, loadPhotoPathsByCrumb, loadUser, randomItem, resolveStop } from '@/viewModels/shared';

// ViewModels call the app's Firebase-backed `api` as the signed-in user. Here that
// client runs over the in-memory store, and the "signed-in user" is `mockUserId`.
let mockStore = new MemoryStore();
let mockApi = createApi({ store: mockStore });
let mockUserId: string | null = 'alicia';

jest.mock('@/models/api/client', () => ({
  get api() {
    return mockApi;
  },
}));
jest.mock('@/models/api/auth', () => ({
  getCurrentUserId: () => mockUserId,
  useAuthUser: () => null,
}));
// Photos resolve to a fake download URL instead of calling Cloud Storage.
jest.mock('@/models/photos', () => {
  const empty = { source: null };
  const resolve = async (path: string | null | undefined) => (path ? { source: { uri: 'https://cdn.test/' + path } } : empty);
  return {
    emptyPhoto: empty,
    resolvePhoto: resolve,
    resolvePhotos: (paths: (string | null | undefined)[]) => Promise.all(paths.map(resolve)),
  };
});
// The hooks aren't exercised here; this keeps expo-router out of the test.
jest.mock('@/viewModels/useAsync', () => ({ useAsync: jest.fn() }));

function useStore(store: MemoryStore, userId: string | null = 'alicia') {
  mockStore = store;
  mockApi = createApi({ store });
  mockUserId = userId;
}

function people(): MemoryStore {
  return new MemoryStore()
    .user('alicia', { name: 'Alicia', handle: '@alicia' })
    .user('lillian', { name: 'Lillian', handle: '@lillian', avatarPath: 'avatars/lillian.jpg' });
}

beforeEach(() => useStore(people()));

describe('shared helpers', () => {
  it('uses the signed-in user as the actor, or an empty id when signed out', () => {
    expect(currentActor()).toEqual({ userId: 'alicia' });
    useStore(people(), null);
    expect(currentActor()).toEqual({ userId: '' });
  });

  it('dateKey gives the local YYYY-MM-DD the API groups days by', () => {
    expect(dateKey(new Date(2024, 0, 5, 23, 59))).toBe('2024-01-05');
  });

  it('randomItem picks from the list, or undefined when empty', () => {
    expect(randomItem([])).toBeUndefined();
    expect(['a', 'b']).toContain(randomItem(['a', 'b']));
  });

  it('loadUser returns the profile with a resolved avatar and stats', async () => {
    useStore(
      people()
        .friendship('lillian', 'alicia')
        .friendship('alicia', 'lillian')
        .crumb('c1', { userId: 'lillian', visitedAt: new Date(2024, 0, 1, 9) })
        .crumb('c2', { userId: 'lillian', visitedAt: new Date(2024, 0, 1, 17) })
        .crumb('c3', { userId: 'lillian', visitedAt: new Date(2024, 0, 2, 9) }),
    );
    expect(await loadUser(currentActor(), 'lillian')).toEqual({
      id: 'lillian',
      name: 'Lillian',
      handle: '@lillian',
      bio: '',
      avatar: { source: { uri: 'https://cdn.test/avatars/lillian.jpg' } },
      daysLogged: 2,
      friendCount: 1,
    });
  });

  it('loadUser returns null for a user that does not exist', async () => {
    expect(await loadUser(currentActor(), 'ghost')).toBeNull();
  });

  describe('resolveStop', () => {
    const stop: DayStop = {
      id: 's1',
      name: 'Cafe',
      time: '10:30 AM',
      city: 'Pittsburgh',
      photoCount: 2,
      audience: 'friends',
      photo: { id: 'p1', storagePath: 'photos/1.jpg' },
      photos: [
        { id: 'p1', storagePath: 'photos/1.jpg' },
        { id: 'p2', storagePath: null },
      ],
    };

    it('lowercases the time, keeps who can see it, and resolves the cover photo', async () => {
      const resolved = await resolveStop(stop);
      expect(resolved).toEqual({
        id: 's1',
        name: 'Cafe',
        time: '10:30 am',
        city: 'Pittsburgh',
        photoCount: 2,
        audience: 'friends',
        photo: { source: { uri: 'https://cdn.test/photos/1.jpg' } },
      });
    });

    it('leaves out who can see it for a friend’s stop', async () => {
      expect(await resolveStop(stop, { audience: false })).not.toHaveProperty('audience');
    });

    it('resolves every photo when asked, with missing ones as empty frames', async () => {
      const resolved = await resolveStop(stop, { withPhotos: true });
      expect(resolved.photos).toEqual([{ source: { uri: 'https://cdn.test/photos/1.jpg' } }, { source: null }]);
    });

    it('has no cover photo when the stop has none', async () => {
      expect((await resolveStop({ ...stop, photo: null })).photo).toBeUndefined();
    });
  });

  it('loadPhotoPathsByCrumb maps each crumb to its photo paths, skipping missing files', async () => {
    useStore(
      people()
        .photo('p1', 'photos/1.jpg')
        .photo('p2', null)
        .photo('p3', 'photos/3.jpg')
        .crumb('a', { userId: 'alicia', visitedAt: new Date(2024, 0, 1, 9), photoIds: ['p1', 'p2'] })
        .crumb('b', { userId: 'alicia', visitedAt: new Date(2024, 0, 2, 9), photoIds: ['p3'] })
        .crumb('c', { userId: 'alicia', visitedAt: new Date(2024, 0, 2, 12), photoIds: [] }),
    );
    const crumbs = await mockApi.crumbs.list(currentActor(), 'alicia');
    const paths = await loadPhotoPathsByCrumb(currentActor(), 'alicia', crumbs);
    expect(Object.fromEntries(paths)).toEqual({ a: ['photos/1.jpg'], b: ['photos/3.jpg'] });
  });
});

describe('friend actions', () => {
  it('request → accept → unfriend', async () => {
    await requestFriend('lillian');
    expect(await mockApi.friends.status(currentActor(), 'lillian')).toEqual({ kind: 'pending', direction: 'outgoing' });

    useStore(mockStore, 'lillian');
    await acceptFriend('alicia');
    expect(await mockApi.friends.status(currentActor(), 'alicia')).toEqual({ kind: 'accepted' });

    await unfriend('alicia');
    expect(await mockApi.friends.status(currentActor(), 'alicia')).toEqual({ kind: 'none' });
  });

  it('cancels a request you sent', async () => {
    await requestFriend('lillian');
    await cancelFriendRequest('lillian');
    expect(await mockApi.friends.status(currentActor(), 'lillian')).toEqual({ kind: 'none' });
  });

  it('cannot accept a request that was never sent', async () => {
    await expect(acceptFriend('lillian')).rejects.toThrow('No pending request');
  });
});

describe('crumb actions', () => {
  const input = {
    placeName: 'Cafe',
    city: 'Pittsburgh',
    visitedAt: new Date(2024, 0, 15, 10),
    note: 'Good latte',
    audience: 'private' as const,
  };

  it('creates a crumb owned by the signed-in user', async () => {
    const id = await createCrumb(input);
    const crumb = await mockStore.getCrumb(id);
    expect(crumb).toMatchObject({ userId: 'alicia', placeName: 'Cafe', note: 'Good latte', audience: 'private', photoIds: [] });
  });

  it('shares, edits and deletes your own crumb', async () => {
    const id = await createCrumb(input);

    await setCrumbAudience(id, 'friends');
    expect((await mockStore.getCrumb(id))?.audience).toBe('friends');

    await updateCrumb(id, { note: 'Better than expected', placeName: 'Corner Cafe' });
    expect(await mockStore.getCrumb(id)).toMatchObject({ note: 'Better than expected', placeName: 'Corner Cafe', audience: 'friends' });

    await deleteCrumb(id);
    expect(await mockStore.getCrumb(id)).toBeNull();
  });

  it('cannot change someone else’s crumb, even a friend’s', async () => {
    useStore(
      people()
        .friendship('alicia', 'lillian')
        .friendship('lillian', 'alicia')
        .crumb('theirs', { userId: 'lillian', audience: 'friends' }),
    );
    await expect(setCrumbAudience('theirs', 'private')).rejects.toThrow(PermissionDeniedError);
    await expect(updateCrumb('theirs', { note: 'hi' })).rejects.toThrow(PermissionDeniedError);
    await expect(deleteCrumb('theirs')).rejects.toThrow(PermissionDeniedError);
    expect((await mockStore.getCrumb('theirs'))?.audience).toBe('friends');
  });
});

describe('saved places', () => {
  it('savedLocationRouteKey makes a URL-safe key from name and city', () => {
    expect(savedLocationRouteKey('Café Lumière', 'Pittsburgh')).toBe('cafe-lumiere-pittsburgh');
    expect(savedLocationRouteKey('  The Porch @ Schenley! ', 'Pittsburgh, PA')).toBe('the-porch-schenley-pittsburgh-pa');
  });

  it('toggleLocationBookmark saves a location, then removes it on the second tap', async () => {
    await toggleLocationBookmark({ name: 'Frick Park', city: 'Pittsburgh' });
    let saved = await mockApi.places.saved(currentActor(), 'alicia');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: 'Frick Park', city: 'Pittsburgh', category: 'Location', photoPath: null });

    await toggleLocationBookmark({ name: 'Frick Park', city: 'Pittsburgh' });
    saved = await mockApi.places.saved(currentActor(), 'alicia');
    expect(saved).toEqual([]);
  });

  it('removeSavedPlace only removes your own places', async () => {
    useStore(
      people()
        .savedPlace('mine', { userId: 'alicia', name: 'Bakery' })
        .savedPlace('theirs', { userId: 'lillian', name: 'Diner' }),
    );
    await removeSavedPlace('theirs');
    await removeSavedPlace('mine');
    expect(await mockStore.listSavedPlaces('alicia')).toEqual([]);
    expect((await mockStore.listSavedPlaces('lillian')).map((p) => p.id)).toEqual(['theirs']);
  });
});

describe('settings', () => {
  it('updatePreferences fills in defaults the first time and keeps earlier changes', async () => {
    await updatePreferences({ autoCrumbsEnabled: true });
    await updatePreferences({ weeklyEmail: true });
    expect(await mockStore.getPreferences('alicia')).toEqual({
      notifications: true,
      locationServices: true,
      weeklyEmail: true,
      darkMode: false,
      autoCrumbsEnabled: true,
    });
  });
});
