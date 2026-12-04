import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Keyboard, StyleSheet, Text, View } from 'react-native';

import type { PlaceSearchResult } from '@/models/api/places';
import { useKeyboardVisible } from '@/viewModels/useKeyboardVisible';
import { LocationMap } from '@/views/components/LocationMap';
import { PlaceSearchDropdown } from '@/views/components/PlaceSearchDropdown';
import { formatLoggedDay, parseDayParam } from '@/models/calendar';
import { Button, Caption, Card, ListRow, PageHeader, Pill, Screen, SearchField, SectionHeading } from '@/views/components/ui';
import { nearbyPlaces } from '@/models/mockData';
import { usePlaceSearch } from '@/viewModels/usePlaceSearch';
import { setPendingLocation } from '@/viewModels/pending-location';
import { colors, fonts } from '@/views/theme';

type Suggestion = { id: string; name: string; subtitle: string; latitude?: number; longitude?: number };

function toSuggestion(place: PlaceSearchResult): Suggestion {
  return {
    id: place.id,
    name: place.name,
    subtitle: place.address || place.category,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

export default function ChooseLocationView() {
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const selectedDay = parseDayParam(dateParam) ?? new Date();
  const [query, setQuery] = useState('Cafe');
  const { results, loading } = usePlaceSearch(query);
  const keyboardVisible = useKeyboardVisible();
  const [searchFocused, setSearchFocused] = useState(false);
  // Google Maps-style suggestions while typing; they close with the keyboard.
  const showDropdown = searchFocused && keyboardVisible && query.trim().length > 0;

  const suggestions: Suggestion[] =
    results.length > 0
      ? results.map(toSuggestion)
      : nearbyPlaces.map((place) => ({ id: place.id, name: place.name, subtitle: place.subtitle }));

  // The place itself, so a later search doesn't silently change what was picked.
  const [picked, setPicked] = useState<Suggestion | null>(null);
  const selected = picked ?? suggestions[0];

  const pickFromSearch = (place: PlaceSearchResult) => {
    setPicked(toSuggestion(place));
    setSearchFocused(false);
    Keyboard.dismiss();
  };
  const confirm = () => {
    if (!selected) return;
    const visitedAt = new Date(selectedDay);
    const now = new Date();
    visitedAt.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds());
    setPendingLocation({
      placeName: selected.name,
      city: 'Pittsburgh',
      visitedAt,
      latitude: selected.latitude ?? null,
      longitude: selected.longitude ?? null,
    });
    router.back();
  };

  return (
    <Screen
      edge="safeArea"
      topOffset={24}
      paddingHorizontal={24}
      footer={(
        <View style={styles.actions}>
          <Button label="Cancel" variant="secondary" fill onPress={() => router.back()} />
          <Button label={selected ? 'Use ' + selected.name : 'Choose location'} fill onPress={confirm} />
        </View>
      )}
    >
      <PageHeader
        back={{ label: 'Add a Crumb' }}
        title={{ title: 'A little stop', fontSize: 44, lineHeight: 49.28 }}
        subtitle={'Add a place to ' + formatLoggedDay(selectedDay)}
        style={styles.header}
      />

      <View style={styles.content}>
        <View style={styles.searchArea}>
          <SearchField
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setSearchFocused(true);
            }}
            onFocus={() => setSearchFocused(true)}
            onSubmit={() => setSearchFocused(false)}
            placeholder="Search a place"
          />
          {showDropdown ? <PlaceSearchDropdown results={results} loading={loading} onSelect={pickFromSearch} /> : null}
        </View>
        <ListRow
          icon={require('@assets/icons/locate-fixed.svg')}
          title="Use current location"
          subtitle="Pittsburgh, Pennsylvania"
          actionLabel="Locate"
        />

        <LocationMap
          latitude={selected?.latitude}
          longitude={selected?.longitude}
          name={selected?.name}
          style={styles.miniMap}
        />

        <SectionHeading label="nearby places" fontSize={19} ruleOpacity={0.6} />
        <Card>
          <View style={styles.selectedHead}>
            <Text style={styles.selectedName}>{selected?.name ?? 'Pick a place'}</Text>
            <Pill label={loading ? 'Searching…' : 'Selected'} tone="selected" />
          </View>
          {selected && <Text style={styles.selectedSubtitle}>{selected.subtitle}</Text>}
        </Card>

        {suggestions
          .filter((s) => s.id !== selected?.id)
          .map((s) => (
            <ListRow key={s.id} title={s.name} subtitle={s.subtitle} actionLabel="Choose" onAction={() => setPicked(s)} />
          ))}

        {loading && <Caption>Searching places…</Caption>}
        <Caption>Not the right spot? Search a place name to refine nearby results.</Caption>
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
  // Above the map and lists so the dropdown can overlap them.
  searchArea: {
    position: 'relative',
    zIndex: 10,
    elevation: 10,
  },
  miniMap: {
    height: 190,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: colors.paper,
  },
  selectedHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  selectedName: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 23,
    lineHeight: 27,
    color: colors.ink,
  },
  selectedSubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20.3,
    color: colors.caption,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
});
