import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar, Caption, PageHeader, Pill, PlaceCard, Screen, SearchField, SectionHeading, StatusMessage } from '@/views/components/ui';
import { savedLocationRouteKey, useFriendSavedPlaces } from '@/viewModels/places';
import { useFriendProfile } from '@/viewModels/users';
import { colors, fonts } from '@/views/theme';

export default function FriendPlacesView() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const friendId = Array.isArray(id) ? id[0] : id;
  const { data: profile, loading: profileLoading } = useFriendProfile(friendId ?? '');
  const friend = profile?.friend;
  const [query, setQuery] = useState('');
  const isFriend = profile?.status.kind === 'accepted';
  const { data: savedPlaces = [], loading: placesLoading } = useFriendSavedPlaces(friendId ?? '', isFriend);
  const places = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const visible = savedPlaces;
    if (!needle) return visible;
    return visible.filter(
      (place) => place.name.toLowerCase().includes(needle) || place.category.toLowerCase().includes(needle) || (place.city ?? '').toLowerCase().includes(needle),
    );
  }, [query, savedPlaces]);

  if (!friend || (profile && profile.status.kind !== 'accepted')) {
    return (
      <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
        <PageHeader back={{ label: 'Back' }} title={{ title: 'Not found', fontSize: 44, lineHeight: 49.28 }} />
        <Caption>{profileLoading ? 'Loading friend…' : 'Saved locations are only available for friends.'}</Caption>
      </Screen>
    );
  }

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
      <PageHeader
        back={{ label: 'Back' }}
        title={{ title: 'Saved places', fontSize: 44, lineHeight: 49.28 }}
        subtitle={`Places ${friend.name} chooses to share`}
        style={styles.header}
      />

      <View style={styles.content}>
        <View style={styles.author}>
          <Avatar photo={friend.avatar} size={52} />
          <View style={styles.authorText}>
            <Text style={styles.authorName}>{friend.name}</Text>
            <Caption>{friend.handle} · Shared collection</Caption>
          </View>
        </View>

        <SearchField value={query} onChangeText={setQuery} placeholder={`Search ${friend.name}’s spots`} />

        <View style={styles.controls}>
          <Pill label="List" tone="selected" />
          <Pill
            label="Map"
            icon={require('@assets/icons/map-pin-chip.svg')}
            tintIcons
            onPress={() => router.push('/map')}
          />
        </View>

        <StatusMessage
          icon={require('@assets/icons/info.svg')}
          title="Shared locations"
          body={`You can see ${friend.name}’s saved locations. Only crumbs they shared with friends appear under each location.`}
        />

        <SectionHeading label="shared spots" fontSize={19} ruleOpacity={0.6} />
        {places.map((place) => (
          <PlaceCard
            key={place.id}
            photo={place.photo}
            title={place.name}
            subtitle={place.category === 'Location' ? place.city ?? '' : `${place.category} • ${place.price}`}
            caption={place.category === 'Location'
              ? `${place.crumbs.length} shared crumb${place.crumbs.length === 1 ? '' : 's'} here · View location`
              : `Saved by ${friend.name} · View place ↗`}
            onPress={() => router.push(
              place.category === 'Location'
                ? `/saved-location/${savedLocationRouteKey(place.name, place.city ?? '')}?friend=${friend.id}` as Href
                : `/place/${place.id}` as Href,
            )}
          />
        ))}
        {placesLoading ? <Caption>Loading saved places…</Caption> : null}
        {!placesLoading && places.length === 0 && <Caption>No shared spots match that search.</Caption>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 24,
  },
  content: {
    gap: 22,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authorText: {
    flex: 1,
    gap: 4,
  },
  authorName: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    color: colors.ink,
  },
  controls: {
    flexDirection: 'row',
    gap: 8,
  },
});
