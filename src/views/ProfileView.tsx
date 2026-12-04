import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { toDayParam } from '@/models/calendar';
import { ProfileCalendar } from '@/views/components/ProfileCalendar';
import { TourAnchor } from '@/views/components/TourOverlay';
import {
  ActionCard,
  Avatar,
  Divider,
  HeroTitle,
  IconButton,
  PhotoCard,
  Screen,
  SectionHeading,
} from '@/views/components/ui';
import { emptyPhoto } from '@/models/photos';
import { savedLocationRouteKey, useSavedPlaces } from '@/viewModels/places';
import { useCurrentUser } from '@/viewModels/users';
import { useLoggedDays } from '@/viewModels/crumbs';
import { colors, fonts } from '@/views/theme';

export default function ProfileView() {
  const { width } = useWindowDimensions();
  const heroWidth = Math.min(width, 354) - 20;
  const ornamentsLeft = heroWidth - 106;
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const { data: currentUser } = useCurrentUser();
  const { data: savedPlaces = [] } = useSavedPlaces();
  const { data: loggedDays = [] } = useLoggedDays(visibleMonth.year, visibleMonth.month);
  const today = new Date();

  const stats = [
    { value: currentUser?.daysLogged ?? '–', label: 'days logged' },
    { value: currentUser?.friendCount ?? '–', label: 'friends' },
  ];

  const shiftMonth = (delta: number) =>
    setVisibleMonth(({ year, month }) => {
      const next = new Date(year, month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });

  return (
    <Screen topOffset={20} contentWidth={354}>
      <HeroTitle title="Profile" height={96} ornamentsLeft={ornamentsLeft} style={styles.inset}>
        <IconButton
          icon={require('@assets/icons/settings-gear.svg')}
          iconSize={24}
          variant="bare"
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
          style={styles.settings}
        />
      </HeroTitle>

      <View style={styles.profileHeader}>
        <TourAnchor id="profile-avatar">
          <Pressable
          onPress={() => router.push('/settings')}
          accessibilityRole="button"
          accessibilityLabel="Open profile settings"
          style={({ pressed }) => pressed && styles.avatarPressed}
        >
          <Avatar
            photo={currentUser?.avatar ?? emptyPhoto}
            size={116}
            // Same edit badge as in Settings; the whole avatar is the tap target.
            badge={
              <View style={styles.editBadge}>
                <Image source={require('@assets/icons/edit.svg')} style={styles.editIcon} />
              </View>
            }
          />
          </Pressable>
        </TourAnchor>
        <Text style={styles.name}>{currentUser?.name}</Text>
        <View style={styles.stats}>
          {stats.flatMap((stat, index) => [
            index > 0 && <View key={stat.label + '-divider'} style={styles.statDivider} />,
            <Pressable
              key={stat.label}
              style={styles.stat}
              accessibilityRole="button"
              onPress={
                stat.label === 'friends' ? () => router.push('/friends' as Href) : undefined
              }
            >
              <Text style={styles.statValue}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </Pressable>,
          ])}
        </View>
      </View>

      <View style={styles.actionCards}>
        <ActionCard
          icon={require('@assets/icons/map-pin-card.svg')}
          title="Save Locations"
          subtitle="All your saved spots"
          color={colors.bark}
          href="/saved-spots"
        />
        <ActionCard
          icon={require('@assets/icons/plus-circle.svg')}
          title="Log a Day"
          subtitle="Record today's places"
          color={colors.crumb}
          href="/log-day"
        />
      </View>

      <ProfileCalendar
        personId={currentUser?.id ?? ''}
        year={visibleMonth.year}
        month={visibleMonth.month}
        today={today}
        shadedDays={loggedDays}
        onShiftMonth={shiftMonth}
        onSelectDay={(date) => router.push('/log-day?date=' + toDayParam(date) as Href)}
      />

      <Divider tone="toast" style={styles.calendarDivider} />

      <SectionHeading label="saved locations" gap={9} labelInset={5} style={[styles.inset, styles.sectionHeading]} />
      <View style={styles.tileRow}>
        {savedPlaces.map((place) => (
          <PhotoCard
            key={place.id}
            variant="stacked"
            photo={place.photo}
            title={place.name}
            subtitle={place.category + ' • ' + place.price}
            size={{ width: 110, height: 130, photoHeight: 80 }}
            labelColor={colors.bark}
            titleSize={13}
            labelPadding={8}
            onPress={() => router.push(
              place.category === 'Location'
                ? `/saved-location/${savedLocationRouteKey(place.name, place.city ?? '')}` as Href
                : `/place/${place.id}` as Href,
            )}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  inset: {
    marginHorizontal: 10,
  },
  avatarPressed: {
    opacity: 0.8,
  },
  // Bottom-right of the 116px avatar (Settings uses 81/82 on its 108px one).
  editBadge: {
    position: 'absolute',
    left: 87,
    top: 88,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.crumb,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editIcon: {
    width: 15,
    height: 15,
  },
  settings: {
    position: 'absolute',
    right: 0,
    top: 22,
  },
  profileHeader: {
    height: 225,
    alignItems: 'center',
    gap: 10,
  },
  name: {
    fontFamily: fonts.display,
    fontSize: 26,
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
