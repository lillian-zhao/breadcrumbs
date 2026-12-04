import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Caption, PageHeader, Pill, PlaceCard, Screen, SearchField, SectionHeading } from '@/views/components/ui';
import { DayMap } from '@/views/components/DayMap';
import { removeSavedPlace, savedLocationRouteKey, useBookmarkedLocations } from '@/viewModels/places';
import { useCurrentUser } from '@/viewModels/users';
import type { MapCrumb } from '@/viewModels/crumbs';
import { colors } from '@/views/theme';

type CollectionView = 'list' | 'map';

export default function SavedSpotsView() {
  const [query, setQuery] = useState('');
  const [view, setView] = useState<CollectionView>('list');
  const { data: currentUser } = useCurrentUser();
  const { data: bookmarkedLocations = [], reload: reloadLocations } = useBookmarkedLocations();
  const [removedLocationIds, setRemovedLocationIds] = useState<string[]>([]);

  const locations = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return bookmarkedLocations.filter((location) => !removedLocationIds.includes(location.id) && (!needle || location.name.toLowerCase().includes(needle) || (location.city ?? '').toLowerCase().includes(needle)));
  }, [query, bookmarkedLocations, removedLocationIds]);

  const locationPins = useMemo<MapCrumb[]>(() => {
    const byLocation = new Map<string, MapCrumb>();
    for (const location of locations) {
      const visit = location.crumbs.find((crumb) => crumb.latitude != null && crumb.longitude != null);
      if (!visit || visit.latitude == null || visit.longitude == null) continue;
      const key = `${location.name.trim().toLowerCase()}|${(location.city ?? '').trim().toLowerCase()}`;
      if (!byLocation.has(key)) {
        byLocation.set(key, {
          id: visit.id,
          placeName: location.name,
          city: location.city ?? '',
          latitude: visit.latitude,
          longitude: visit.longitude,
          visitedAt: visit.visitedAt,
        });
      }
    }
    return [...byLocation.values()];
  }, [locations]);

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
      <PageHeader
        back={{ label: 'Profile' }}
        title={{ title: 'Saved locations', fontSize: 44, lineHeight: 49.28 }}
        subtitle={currentUser ? `${currentUser.name} · Your bookmarked locations` : 'Your bookmarked locations'}
        style={styles.header}
      />

      <View style={styles.content}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search your saved locations" />

        <View style={styles.controls}>
          <Pill
            label="List"
            icon={require('@assets/icons/list.svg')}
            tintIcons
            tone={view === 'list' ? 'selected' : 'default'}
            onPress={() => setView('list')}
          />
          <Pill
            label="Map"
            icon={require('@assets/icons/map-pin-chip.svg')}
            tintIcons
            tone={view === 'map' ? 'selected' : 'default'}
            onPress={() => setView('map')}
          />
        </View>

        {view === 'map' ? (
          <View style={styles.mapArea}>
            <DayMap variant="mine" crumbs={locationPins} onSelectPin={(id) => router.push(`/pin/${id}` as Href)} />
            {locationPins.length === 0 && <Caption>None of your bookmarked locations have map coordinates yet.</Caption>}
          </View>
        ) : <>
        <SectionHeading label="bookmarked locations" fontSize={19} ruleOpacity={0.6} />
        {locations.map((location) => {
          return (
            <PlaceCard
              key={location.id}
              photo={location.photo}
              title={location.name}
              subtitle={location.city ?? ''}
              caption={`${location.crumbs.length} crumb${location.crumbs.length === 1 ? '' : 's'} here · View location`}
              onPress={() => router.push(`/saved-location/${savedLocationRouteKey(location.name, location.city ?? '')}` as Href)}
              onBookmark={() => {
                setRemovedLocationIds((ids) => [...ids, location.id]);
                removeSavedPlace(location.id).catch(console.warn).finally(() => {
                  void reloadLocations();
                });
              }}
            />
          );
        })}
        {bookmarkedLocations.length === 0 && <Caption>Bookmark a location from one of your crumbs to find its visits here.</Caption>}
        </>}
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
  controls: {
    flexDirection: 'row',
    gap: 8,
  },
  mapArea: {
    height: 480,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: colors.paper,
  },
});
