import { api } from '@/models/api/client';
import type { FriendshipState } from '@/models/api';
import { resolvePhoto } from '@/models/photos';
import type { Friend } from '@/models/types';

import { currentActor, loadUser, useCurrentUserId } from './shared';
import { useAsync } from './useAsync';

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

export function updateProfile(patch: { name?: string; handle?: string; bio?: string; avatarPath?: string | null }) {
  return api.users.update(currentActor(), patch);
}
