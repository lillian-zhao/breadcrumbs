import { api } from '@/models/api/client';
import type { Preferences } from '@/models/api';
import type { LinkedAccount } from '@/models/types';

import { currentActor, useCurrentUserId } from './shared';
import { useAsync } from './useAsync';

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

export function updatePreferences(patch: Partial<Preferences>) {
  return api.preferences.update(currentActor(), patch);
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
