import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Caption, PageHeader, PlaceCard, Screen, SearchField, SectionHeading } from '@/views/components/ui';
import { savedLocationRouteKey, useFriendsBookmarkedLocations } from '@/viewModels/places';

export default function RecommendView() {
  const [query, setQuery] = useState('');
  const { data: locations = [], loading, error } = useFriendsBookmarkedLocations();

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return locations;
    return locations.filter((location) =>
      `${location.name} ${location.city} ${location.friendName}`.toLowerCase().includes(needle),
    );
  }, [query, locations]);

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
      <PageHeader
        back={{ label: 'Friends' }}
        title={{ title: 'Recs', fontSize: 60, lineHeight: 69, ornaments: 'friends' }}
        subtitle="Places your friends have bookmarked and shared with you"
        style={styles.header}
      />

      <View style={styles.content}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search places" />
        <SectionHeading
          label={results.length === 1 ? '1 matching place' : `${results.length} matching places`}
          fontSize={19}
          ruleOpacity={0.6}
        />
        {results.map((location) => (
          <PlaceCard
            key={`${location.friendId}:${location.id}`}
            photo={location.photo}
            title={location.name}
            subtitle={`${location.city} · ${location.friendName}`}
            caption={`${location.crumbs.length} shared crumb${location.crumbs.length === 1 ? '' : 's'} · Bookmarked by ${location.friendName}`}
            onPress={() => router.push(
              `/saved-location/${savedLocationRouteKey(location.name, location.city ?? '')}?friend=${location.friendId}` as Href,
            )}
          />
        ))}
        {results.length === 0 && (
          <Caption>
            {loading
              ? 'Loading friends’ bookmarks…'
              : error
                ? 'Could not load friends’ bookmarked locations.'
                : query.trim()
                  ? `No bookmarked locations match “${query.trim()}”.`
                  : 'Your friends have no bookmarked locations with shared crumbs yet.'}
          </Caption>
        )}
      </View>
    </Screen>
  );
}

const styles = {
  header: { marginBottom: 24 },
  content: { gap: 22 },
};
