import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Caption, ListRow, PageHeader, Screen, SectionHeading } from '@/views/components/ui';
import { savedLocationRouteKey, useBookmarkedLocations, useFriendSavedPlaces } from '@/viewModels/places';

export default function SavedLocationView() {
  const { id, friend: friendParam } = useLocalSearchParams<{ id: string; friend?: string }>();
  const locationId = Array.isArray(id) ? id[0] : id;
  const friendId = Array.isArray(friendParam) ? friendParam[0] : friendParam;
  const { data: myLocations = [], loading: myLoading, error: myError } = useBookmarkedLocations();
  const { data: friendPlaces = [], loading: friendLoading, error: friendError } = useFriendSavedPlaces(friendId ?? '', !!friendId);
  const locations = friendId ? friendPlaces : myLocations;
  const loading = friendId ? friendLoading : myLoading;
  const error = friendId ? friendError : myError;
  const location = locations.find((item) => item.category === 'Location' && savedLocationRouteKey(item.name, item.city ?? '') === locationId);

  if (!location) {
    return (
      <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
        <PageHeader back={{ label: friendId ? 'Saved places' : 'Saved locations' }} title={{ title: 'Saved location', fontSize: 44, lineHeight: 49.28 }} />
        <Caption>{loading ? 'Loading this location…' : error ? 'Could not load this location.' : 'This location is no longer saved.'}</Caption>
      </Screen>
    );
  }

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
      <PageHeader
        back={{ label: friendId ? 'Saved places' : 'Saved locations' }}
        title={{ title: location.name, fontSize: 44, lineHeight: 49.28 }}
        subtitle={location.city}
        style={styles.header}
      />
      <View style={styles.content}>
        <SectionHeading label={friendId ? 'their shared crumbs here' : 'your crumbs here'} fontSize={19} ruleOpacity={0.6} />
        {location.crumbs.length ? location.crumbs.map((crumb) => (
          <ListRow
            key={crumb.id}
            title={crumb.visitedAt.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            subtitle={`${crumb.photoCount} ${crumb.photoCount === 1 ? 'picture' : 'pictures'}${crumb.note ? ` · ${crumb.note}` : ''}`}
            actionLabel="View"
            onAction={() => router.push(friendId ? `/crumb/${crumb.id}?friend=${friendId}` as Href : `/crumb/${crumb.id}` as Href)}
          />
        )) : <Caption>No crumbs here yet.</Caption>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: 24 },
  content: { gap: 22 },
});
