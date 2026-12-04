import { beforeEach, describe, expect, it } from '@jest/globals';

import { clearPendingLocation, getPendingLocation, setPendingLocation } from '@/viewModels/pending-location';
import { addPendingPhoto, clearPendingPhotos, getPendingPhotos } from '@/viewModels/pending-photos';
import { refreshAll, registerRefresher } from '@/viewModels/refresh';

describe('pending location (Choose location → Add a crumb)', () => {
  beforeEach(() => clearPendingLocation());

  it('starts empty', () => {
    expect(getPendingLocation()).toBeNull();
  });

  it('hands the chosen place back to the composer', () => {
    const place = { placeName: 'Cafe', city: 'Pittsburgh', visitedAt: new Date(2024, 0, 15, 10), latitude: 40.44, longitude: -79.99 };
    setPendingLocation(place);
    expect(getPendingLocation()).toEqual(place);
  });

  it('replaces an earlier choice and clears on cancel or save', () => {
    setPendingLocation({ placeName: 'A', city: 'X', visitedAt: new Date(), latitude: null, longitude: null });
    setPendingLocation({ placeName: 'B', city: 'X', visitedAt: new Date(), latitude: null, longitude: null });
    expect(getPendingLocation()?.placeName).toBe('B');
    clearPendingLocation();
    expect(getPendingLocation()).toBeNull();
  });
});

describe('pending photos (Edit photo → Add a crumb)', () => {
  beforeEach(() => clearPendingPhotos());

  it('keeps uploaded photos in order until the crumb is saved', () => {
    addPendingPhoto('p1', 'file:///one.jpg');
    addPendingPhoto('p2', 'file:///two.jpg');
    expect(getPendingPhotos()).toEqual([
      { photoId: 'p1', uri: 'file:///one.jpg' },
      { photoId: 'p2', uri: 'file:///two.jpg' },
    ]);
  });

  it('returns a copy, so a screen cannot change the list by accident', () => {
    addPendingPhoto('p1', 'file:///one.jpg');
    getPendingPhotos().push({ photoId: 'oops', uri: '' });
    expect(getPendingPhotos()).toHaveLength(1);
  });

  it('clears everything', () => {
    addPendingPhoto('p1', 'file:///one.jpg');
    clearPendingPhotos();
    expect(getPendingPhotos()).toEqual([]);
  });
});

describe('pull to refresh registry', () => {
  it('re-runs every loader on screen and waits for all of them', async () => {
    const finished: string[] = [];
    const removeA = registerRefresher(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      finished.push('a');
    });
    const removeB = registerRefresher(async () => {
      finished.push('b');
    });

    await refreshAll();
    expect(finished.sort()).toEqual(['a', 'b']);

    removeA();
    removeB();
  });

  it('stops calling a loader once its screen loses focus', async () => {
    let calls = 0;
    const remove = registerRefresher(async () => {
      calls += 1;
    });
    await refreshAll();
    remove();
    await refreshAll();
    expect(calls).toBe(1);
  });

  it('does nothing when no screen is registered', async () => {
    await expect(refreshAll()).resolves.toBeUndefined();
  });
});
