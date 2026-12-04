import { describe, expect, it } from '@jest/globals';

import type { FriendshipState } from '@/models/api';
import { canViewCrumbs, formatHandle, friendButton, lockedProfileNote } from '@/viewModels/friendProfile';

const none: FriendshipState = { kind: 'none' };
const accepted: FriendshipState = { kind: 'accepted' };
const outgoing: FriendshipState = { kind: 'pending', direction: 'outgoing' };
const incoming: FriendshipState = { kind: 'pending', direction: 'incoming' };

describe('friendButton', () => {
  it('shows a red "Friend" request button to someone you are not friends with', () => {
    expect(friendButton(none)).toEqual({ label: 'Friend', done: false, action: 'request' });
  });

  it('shows a red "Accept" button when they sent you a request', () => {
    expect(friendButton(incoming)).toEqual({ label: 'Accept', done: false, action: 'accept' });
  });

  it('turns white with "Requested" after you send a request, and tapping cancels it', () => {
    expect(friendButton(outgoing)).toEqual({ label: 'Requested', done: true, action: 'cancel' });
  });

  it('turns white with "Friends" once you are friends, and tapping unfriends', () => {
    expect(friendButton(accepted)).toEqual({ label: 'Friends', done: true, action: 'unfriend' });
  });

  it('is red exactly when you have not acted yet', () => {
    expect(friendButton(none)?.done).toBe(false);
    expect(friendButton(incoming)?.done).toBe(false);
    expect(friendButton(outgoing)?.done).toBe(true);
    expect(friendButton(accepted)?.done).toBe(true);
  });

  it('is hidden while loading, on your own profile, and for blocked users', () => {
    expect(friendButton(undefined)).toBeNull();
    expect(friendButton({ kind: 'self' })).toBeNull();
    expect(friendButton({ kind: 'blocked', blockedBy: 'you' })).toBeNull();
    expect(friendButton({ kind: 'blocked', blockedBy: 'them' })).toBeNull();
    expect(friendButton({ kind: 'blocked', blockedBy: 'both' })).toBeNull();
  });
});

describe('canViewCrumbs', () => {
  it('only lets accepted friends see crumbs, the calendar and saved spots', () => {
    expect(canViewCrumbs(accepted)).toBe(true);
    expect(canViewCrumbs(none)).toBe(false);
    expect(canViewCrumbs(outgoing)).toBe(false);
    expect(canViewCrumbs(incoming)).toBe(false);
    expect(canViewCrumbs({ kind: 'blocked', blockedBy: 'them' })).toBe(false);
    expect(canViewCrumbs(undefined)).toBe(false);
  });
});

describe('formatHandle', () => {
  it('adds a single leading @', () => {
    expect(formatHandle('lillian')).toBe('@lillian');
    expect(formatHandle('@lillian')).toBe('@lillian');
  });

  it('trims whitespace', () => {
    expect(formatHandle('  alicia ')).toBe('@alicia');
  });

  it('returns an empty string when there is no handle, so the line is hidden', () => {
    expect(formatHandle('')).toBe('');
    expect(formatHandle('   ')).toBe('');
    expect(formatHandle(undefined)).toBe('');
  });
});

describe('lockedProfileNote', () => {
  it('tells you to become friends to view their crumbs', () => {
    expect(lockedProfileNote('Lillian', none)).toBe('Become friends with Lillian to view their crumbs.');
    expect(lockedProfileNote('Lillian', incoming)).toBe('Become friends with Lillian to view their crumbs.');
  });

  it('says the request was sent while it is pending on their side', () => {
    expect(lockedProfileNote('Lillian', outgoing)).toBe(
      'Friend request sent. Once Lillian accepts, you’ll be able to view their crumbs.',
    );
  });
});
