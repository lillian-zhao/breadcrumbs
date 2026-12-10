import { api } from '@/models/api/client';
import { resolvePhoto } from '@/models/photos';
import type { FriendActivity, Highlight } from '@/models/types';

import { currentActor, useCurrentUserId, type Actor } from './shared';
import { useAsync } from './useAsync';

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
        day: highlight.day,
        photo: await resolvePhoto(highlight.photo?.storagePath),
      })),
    );
  }, [userId]);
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
