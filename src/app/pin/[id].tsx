import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { formatLoggedDay } from '@/components/calendar';
import { CrumbMemory } from '@/components/CrumbMemory';
import { LocationMap } from '@/components/LocationMap';
import { Button, Caption, ListRow, PageHeader, Screen, SectionHeading } from '@/components/ui';
import { usePinDetails } from '@/data';
import { colors } from '@/theme';

export default function PinDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const crumbId = Array.isArray(id) ? id[0] : id;
  const { data: details, loading, error } = usePinDetails(crumbId ?? '');

  if (!details) {
    return (
      <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
        <PageHeader back={{ label: 'Map' }} title={{ title: 'Crumb details', fontSize: 44, lineHeight: 49.28 }} />
        <Caption>
          {loading ? 'Loading this crumb…' : error ? 'Could not load this crumb.' : 'That crumb could not be found.'}
        </Caption>
      </Screen>
    );
  }

  const { pin, date, stops } = details;
  const selectedStop = stops.find((stop) => stop.id === pin.id);
  const associatedStops = stops.filter((stop) => stop.id !== pin.id);
  const time = pin.visitedAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
      <PageHeader
        back={{ label: 'Map' }}
        title={{ title: pin.placeName, fontSize: 44, lineHeight: 49.28 }}
        subtitle={`${formatLoggedDay(date)} · ${pin.city}`}
        style={styles.header}
      />

      <View style={styles.content}>
        <LocationMap
          latitude={pin.latitude}
          longitude={pin.longitude}
          name={pin.placeName}
          style={styles.map}
        />

        <CrumbMemory
          photo={selectedStop?.photo ?? { source: null }}
          placeName={pin.placeName}
          city={pin.city}
          time={time}
          note={pin.note}
        />

        <Button
          label="Edit this crumb"
          variant="secondary"
          icon={require('@assets/icons/locate-fixed.svg')}
          onPress={() => router.push(`/edit-location?stop=${pin.id}` as Href)}
        />

        <SectionHeading label="other crumbs this day" fontSize={19} ruleOpacity={0.6} />
        {associatedStops.length > 0 ? (
          associatedStops.map((stop) => (
            <ListRow
              key={stop.id}
              title={stop.name}
              subtitle={`${stop.time} · ${stop.city} · ${stop.photoCount} ${stop.photoCount === 1 ? 'photo' : 'photos'}`}
              actionLabel="View crumb"
              onAction={() => router.push(`/pin/${stop.id}` as Href)}
            />
          ))
        ) : (
          <Caption>This is the only crumb logged that day.</Caption>
        )}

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
  map: {
    height: 220,
    overflow: 'hidden',
    borderRadius: 12,
    backgroundColor: colors.paper,
  },
});
