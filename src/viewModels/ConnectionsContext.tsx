import { createContext, use, useCallback, useMemo, useState, type PropsWithChildren } from 'react';
import { ConfirmationSheet } from '@/views/components/ConfirmationSheet';

import { getCurrentUserId, useAuthUser } from '@/models/api/auth';
import { api } from '@/models/api/client';
import { useAsync } from '@/viewModels/useAsync';
import { resolvePhoto } from '@/models/photos';
import type { Photo } from '@/models/types';

type Connections = {
  friendIds: ReadonlySet<string>;
  requestedIds: ReadonlySet<string>;
  outgoing: { id: string; name: string; handle: string; avatar: Photo }[];
  incoming: { id: string; name: string; handle: string; avatar: Photo }[];
  loading: boolean;
  isFriend: (id: string) => boolean;
  isRequested: (id: string) => boolean;
  requestFriend: (id: string) => Promise<void>;
  cancelFriendRequest: (id: string) => Promise<void>;
  unfriend: (id: string) => Promise<void>;
  accept: (id: string) => Promise<void>;
};

const ConnectionsContext = createContext<Connections | null>(null);

export function useUnfriendConfirmation() {
  const [target, setTarget] = useState<{ name: string; onConfirm: () => void | Promise<void> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const confirmUnfriend = (name: string, onConfirm: () => void | Promise<void>) => {
    setError(undefined);
    setTarget({ name, onConfirm });
  };
  const close = () => {
    if (!busy) setTarget(null);
  };
  const unfriend = async () => {
    if (!target || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      await target.onConfirm();
      setTarget(null);
    } catch (reason) {
      console.warn(reason);
      setError(`Could not unfriend ${target.name}. Try again.`);
    } finally {
      setBusy(false);
    }
  };

  return {
    confirmUnfriend,
    confirmation: (
      <ConfirmationSheet
        visible={target !== null}
        title={target ? `Unfriend ${target.name}?` : 'Unfriend?'}
        body="If you want to be friends again, you’ll need to send a new friend request."
        confirmLabel="Unfriend"
        busyLabel="Unfriending…"
        busy={busy}
        error={error}
        onCancel={close}
        onConfirm={() => { void unfriend(); }}
      />
    ),
  };
}

/** Mutual friends and outgoing requests of the signed-in user, backed by Firestore. */
export function ConnectionsProvider({ children }: PropsWithChildren) {
  useAuthUser();
  const userId = getCurrentUserId() ?? '';

  const { data, reload, loading } = useAsync(
    async () => {
      if (!userId) return { friends: [] as string[], requested: [] as string[], outgoing: [] as { id: string; name: string; handle: string; avatar: Photo }[], incoming: [] as { id: string; name: string; handle: string; avatar: Photo }[] };
      const [friends, outgoing, incoming] = await Promise.all([
        api.friends.list({ userId }, userId),
        api.friends.outgoing(userId),
        api.friends.incoming(userId),
      ]);
      return {
        friends: friends.map((friend) => friend.id),
        requested: outgoing.map((req) => req.userId),
        outgoing: await Promise.all(outgoing.map(async (req) => ({
          id: req.userId,
          name: req.name,
          handle: req.handle,
          avatar: await resolvePhoto(req.avatarPath),
        }))),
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
  const outgoing = useMemo(() => data?.outgoing ?? [], [data]);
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
      outgoing,
      incoming,
      loading,
      isFriend: (id) => friendIds.has(id),
      isRequested: (id) => requestedIds.has(id),
      requestFriend,
      cancelFriendRequest,
      unfriend,
      accept,
    }),
    [friendIds, requestedIds, outgoing, incoming, loading, requestFriend, cancelFriendRequest, unfriend, accept],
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
