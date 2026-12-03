import { Alert } from 'react-native';
import { createContext, use, useCallback, useMemo, type PropsWithChildren } from 'react';

import { getCurrentUserId, useAuthUser } from '@/api/auth';
import { api } from '@/api/client';
import { useAsync } from '@/hooks/useAsync';
import { resolvePhoto } from '@/data/photos';
import type { Photo } from '@/data/types';

type Connections = {
  friendIds: ReadonlySet<string>;
  requestedIds: ReadonlySet<string>;
  incoming: { id: string; name: string; handle: string; avatar: Photo }[];
  isFriend: (id: string) => boolean;
  isRequested: (id: string) => boolean;
  requestFriend: (id: string) => Promise<void>;
  cancelFriendRequest: (id: string) => Promise<void>;
  unfriend: (id: string) => Promise<void>;
  accept: (id: string) => Promise<void>;
};

const ConnectionsContext = createContext<Connections | null>(null);

export function confirmUnfriend(name: string, onConfirm: () => void) {
  Alert.alert(
    `Unfriend ${name}?`,
    'If you want to be friends again, you’ll need to send a new friend request.',
    [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Unfriend', style: 'destructive', onPress: onConfirm },
    ],
  );
}

/** Mutual friends and outgoing requests of the signed-in user, backed by Firestore. */
export function ConnectionsProvider({ children }: PropsWithChildren) {
  useAuthUser();
  const userId = getCurrentUserId() ?? '';

  const { data, reload } = useAsync(
    async () => {
      if (!userId) return { friends: [] as string[], requested: [] as string[], incoming: [] as { id: string; name: string; handle: string; avatar: Photo }[] };
      const [friends, outgoing, incoming] = await Promise.all([
        api.friends.list({ userId }, userId),
        api.friends.outgoing(userId),
        api.friends.incoming(userId),
      ]);
      return {
        friends: friends.map((friend) => friend.id),
        requested: outgoing.map((req) => req.userId),
        incoming: await Promise.all(incoming.map(async (req) => ({
          id: req.userId,
          name: req.name,
          handle: req.handle,
          avatar: await resolvePhoto(req.avatarPath),
        }))),
      };
    },
    [userId],
  );

  const friendIds = useMemo(() => new Set(data?.friends ?? []), [data]);
  const requestedIds = useMemo(() => new Set(data?.requested ?? []), [data]);
  const incoming = useMemo(() => data?.incoming ?? [], [data]);

  const requestFriend = useCallback(
    async (id: string) => {
      if (!userId) return;
      await api.friends.request({ userId }, id);
      await reload();
    },
    [userId, reload],
  );

  const cancelFriendRequest = useCallback(async (id: string) => {
    if (!userId) return;
    await api.friends.cancelRequest({ userId }, id);
    await reload();
  }, [userId, reload]);

  const unfriend = useCallback(
    async (id: string) => {
      if (!userId) return;
      await api.friends.unfriend({ userId }, id);
      await reload();
    },
    [userId, reload],
  );

  const accept = useCallback(async (id: string) => {
    if (!userId) return;
    await api.friends.accept({ userId }, id);
    await reload();
  }, [userId, reload]);

  const value = useMemo<Connections>(
    () => ({
      friendIds,
      requestedIds,
      incoming,
      isFriend: (id) => friendIds.has(id),
      isRequested: (id) => requestedIds.has(id),
      requestFriend,
      cancelFriendRequest,
      unfriend,
      accept,
    }),
    [friendIds, requestedIds, incoming, requestFriend, cancelFriendRequest, unfriend, accept],
  );

  return <ConnectionsContext.Provider value={value}>{children}</ConnectionsContext.Provider>;
}

export function useConnections() {
  const value = use(ConnectionsContext);
  if (!value) {
    throw new Error('useConnections must be used within a ConnectionsProvider');
  }
  return value;
}
