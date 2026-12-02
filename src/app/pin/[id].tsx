import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { formatLoggedDay } from '@/components/calendar';
import { LocationMap } from '@/components/LocationMap';
import { Button, Caption, Card, ListRow, PageHeader, Photo, Pill, Screen, SectionHeading } from '@/components/ui';
import { usePinDetails } from '@/data';
import { colors, fonts } from '@/theme';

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
  const crumbPhotos = selectedStop?.photos?.length
    ? selectedStop.photos
    : selectedStop?.photo
      ? [selectedStop.photo]
      : [];
  const associatedStops = stops.filter((stop) => stop.id !== pin.id);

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

        <Card>
          <Pill label="Selected crumb" tone="selected" />
          <Text style={styles.pinName}>{pin.placeName}</Text>
          <Caption>
            {selectedStop?.time ?? pin.visitedAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
            {' · '}{pin.city}
          </Caption>
        </Card>

        {crumbPhotos.length > 0 && (
          <View style={styles.crumbPhotos}>
            {crumbPhotos.map((photo, index) => (
              <Photo key={index} photo={photo} style={styles.crumbPhoto} />
            ))}
          </View>
        )}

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

        <Button
          label="Edit this crumb"
          variant="secondary"
          icon={require('@assets/icons/locate-fixed.svg')}
          onPress={() => router.push(`/edit-location?stop=${pin.id}` as Href)}
        />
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
  crumbPhotos: { gap: 10 },
  crumbPhoto: { width: '100%', height: 240, borderRadius: 12 },
  pinName: {
    fontFamily: fonts.display,
    fontSize: 23,
    lineHeight: 27,
    color: colors.ink,
  },
});
