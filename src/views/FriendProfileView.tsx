import { Image } from 'expo-image';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { toDayParam } from '@/models/calendar';
import { useUnfriendConfirmation } from '@/viewModels/ConnectionsContext';
import { ProfileCalendar } from '@/views/components/ProfileCalendar';
import {
  ActionCard,
  Avatar,
  BackButton,
  Caption,
  Card,
  Divider,
  HeroTitle,
  PhotoCard,
  Pill,
  Screen,
  SectionHeading,
} from '@/views/components/ui';
import {
  canViewCrumbs,
  formatHandle,
  friendButton,
  lockedProfileNote,
  type FriendButtonAction,
} from '@/viewModels/friendProfile';
import { acceptFriend, cancelFriendRequest, requestFriend, unfriend } from '@/viewModels/friends';
import { savedLocationRouteKey, useFriendSavedPlaces } from '@/viewModels/places';
import { useFriendProfile } from '@/viewModels/users';
import { useSharedDaysByMonth } from '@/viewModels/crumbs';
import { colors, fonts } from '@/views/theme';

const runFriendAction: Record<FriendButtonAction, (friendId: string) => Promise<void>> = {
  request: requestFriend,
  accept: acceptFriend,
  cancel: cancelFriendRequest,
  unfriend,
};

export default function FriendProfileView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const friendId = (Array.isArray(id) ? id[0] : id) ?? '';
  const { data, loading, reload } = useFriendProfile(friendId);
  const { confirmUnfriend, confirmation } = useUnfriendConfirmation();
  const { data: friendPlaces = [] } = useFriendSavedPlaces(friendId, data?.status.kind === 'accepted');
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const today = new Date();
  const sharedDays = useSharedDaysByMonth(friendId, visibleMonth.year);
  const [saving, setSaving] = useState(false);

  const friend = data?.friend;
  const status = data?.status;
  const isFriend = canViewCrumbs(status);
  const action = friendButton(status);
  const runAction = action ? () => runFriendAction[action.action](friendId) : undefined;
  const handle = formatHandle(friend?.handle);

  if (!friend) {
    return (
      <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
        <BackButton label="Friends" />
        <Caption>{loading ? 'Loading…' : 'That person isn’t in your circle yet.'}</Caption>
      </Screen>
    );
  }

  const places = friendPlaces;
  const daysShared = Object.values(sharedDays.data ?? {}).reduce((total, days) => total + (days?.length ?? 0), 0);
  const stats = [
    { value: daysShared, label: 'days shared' },
    { value: places.length, label: 'saved spots' },
  ];

  const shiftMonth = (delta: number) =>
    setVisibleMonth(({ year, month }) => {
      const next = new Date(year, month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });

  return (
    <Screen topOffset={20} contentWidth={354}>
      <BackButton label="Friends" style={styles.back} />
      <HeroTitle title="Profile" height={96} ornamentsLeft={277} style={styles.inset} />

      <View style={styles.profileHeader}>
        <Avatar photo={friend.avatar} size={116} />
        <View style={styles.nameBlock}>
          <Text style={styles.name}>{friend.name}</Text>
          {!!handle && <Text style={styles.handle}>{handle}</Text>}
        </View>
        {action && (
          <Pill
            label={action.label}
            icon={action.done ? require('@assets/icons/check.svg') : undefined}
            tintIcons
            // Red until you've acted; white once friended or requested.
            tone={action.done ? 'default' : 'selected'}
            size="action"
            style={styles.friendButton}
            loading={saving}
            onPress={
              runAction && !saving
              ? () => {
                    const perform = async () => {
                      setSaving(true);
                      try {
                        await runAction();
                        await reload();
                      } finally {
                        setSaving(false);
                      }
                    };
                    if (status?.kind === 'accepted') confirmUnfriend(friend.name, perform);
                    else void perform().catch(console.warn);
                  }
                : undefined
            }
          />
        )}
        {isFriend && (
          <View style={styles.stats}>
            {stats.flatMap((stat, index) => [
              index > 0 && <View key={stat.label + '-divider'} style={styles.statDivider} />,
              <View key={stat.label} style={styles.stat}>
                <Text style={styles.statValue}>{stat.value}</Text>
                <Text style={styles.statLabel}>{stat.label}</Text>
              </View>,
            ])}
          </View>
        )}
      </View>

      {!isFriend && (
        <Card style={styles.inset}>
          {!!friend.bio && <Text style={styles.bio}>{friend.bio}</Text>}
          <View style={styles.lockedNote}>
            <Image source={require('@assets/icons/lock.svg')} style={styles.lockIcon} tintColor={colors.bark} />
            <Text style={styles.lockedText}>{lockedProfileNote(friend.name, status)}</Text>
          </View>
        </Card>
      )}

      {isFriend && (
        <>
          <View style={styles.actionCards}>
            <ActionCard
              icon={require('@assets/icons/map-pin-card.svg')}
              title="Saved spots"
              subtitle={'Places ' + friend.name + ' shares'}
              color={colors.bark}
              href={'/friend-places/' + friend.id as Href}
            />
            <ActionCard
              icon={require('@assets/icons/plus-circle.svg')}
              title="Their week"
              subtitle="A shared recap"
              color={colors.crumb}
              href={'/wrapped?friend=' + friend.id as Href}
            />
          </View>

          <ProfileCalendar
            personId={friend.id}
            year={visibleMonth.year}
            month={visibleMonth.month}
            today={today}
            shadedDays={sharedDays.data?.[visibleMonth.month] ?? []}
            onShiftMonth={shiftMonth}
            onSelectDay={(date) => router.push('/journal/' + friend.id + '?date=' + toDayParam(date) as Href)}
          />

          <Divider tone="toast" style={styles.calendarDivider} />

          <SectionHeading label="saved locations" gap={9} labelInset={5} style={[styles.inset, styles.sectionHeading]} />
          <View style={styles.tileRow}>
            {places.map((place) => (
              <PhotoCard
                key={place.id}
                variant="stacked"
                photo={place.photo}
                title={place.name}
                subtitle={place.category === 'Location' ? place.city ?? '' : place.category + ' • ' + place.price}
                size={{ width: 110, height: 130, photoHeight: 80 }}
                labelColor={colors.bark}
                titleSize={13}
                labelPadding={8}
                onPress={() => router.push(
                  place.category === 'Location'
                    ? `/saved-location/${savedLocationRouteKey(place.name, place.city ?? '')}?friend=${friend.id}` as Href
                    : `/place/${place.id}` as Href,
                )}
              />
            ))}
          </View>
        </>
      )}
      {confirmation}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: {
    marginLeft: 10,
  },
  inset: {
    marginHorizontal: 10,
  },
  profileHeader: {
    minHeight: 225,
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  nameBlock: {
    alignItems: 'center',
    gap: 2,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.ink,
  },
  handle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.caption,
  },
  friendButton: {
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  lockedNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  lockIcon: {
    width: 16,
    height: 16,
  },
  lockedText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.bark,
  },
  bio: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20.3,
    color: colors.ink,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.toast,
  },
  stat: {
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    color: colors.ink,
  },
  statLabel: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.bark,
  },
  actionCards: {
    flexDirection: 'row',
    gap: 14,
  },
  calendarDivider: {
    marginTop: 14,
  },
  sectionHeading: {
    height: 37,
    marginTop: 15,
    marginBottom: 11,
  },
  tileRow: {
    flexDirection: 'row',
    gap: 12,
  },
});
