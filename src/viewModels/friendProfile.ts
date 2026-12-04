import type { FriendshipState } from '@/models/api';

/** What tapping the friend button does; the view maps it to an API call. */
export type FriendButtonAction = 'request' | 'accept' | 'cancel' | 'unfriend';

export type FriendButton = {
  label: string;
  /** true = already friends or request sent (white button with a check); false = call to action (red). */
  done: boolean;
  action: FriendButtonAction;
};

/** The friend button for a relationship; null hides it (self, blocked, or still loading). */
export function friendButton(status: FriendshipState | undefined): FriendButton | null {
  if (!status) return null;
  switch (status.kind) {
    case 'accepted':
      return { label: 'Friends', done: true, action: 'unfriend' };
    case 'pending':
      return status.direction === 'incoming'
        ? { label: 'Accept', done: false, action: 'accept' }
        : { label: 'Requested', done: true, action: 'cancel' };
    case 'none':
      return { label: 'Friend', done: false, action: 'request' };
    default:
      return null;
  }
}

/** Crumbs, the calendar and saved spots are only shown to accepted friends. */
export function canViewCrumbs(status: FriendshipState | undefined): boolean {
  return status?.kind === 'accepted';
}

/** "lillian" or "@lillian" → "@lillian"; blank → "". */
export function formatHandle(handle: string | undefined): string {
  const trimmed = handle?.trim() ?? '';
  if (!trimmed) return '';
  return trimmed.startsWith('@') ? trimmed : '@' + trimmed;
}

/** The note shown on a profile you can't see crumbs for yet. */
export function lockedProfileNote(name: string, status: FriendshipState | undefined): string {
  if (status?.kind === 'pending' && status.direction === 'outgoing') {
    return `Friend request sent. Once ${name} accepts, you’ll be able to view their crumbs.`;
  }
  return `Become friends with ${name} to view their crumbs.`;
}
