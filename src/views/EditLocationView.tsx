import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { LocationMap } from '@/views/components/LocationMap';
import { formatLoggedDay } from '@/models/calendar';
import { Button, Caption, Card, PageHeader, Photo, Screen, SearchField, SectionHeading, TextField } from '@/views/components/ui';
import { updateCrumb, usePinDetails } from '@/viewModels/crumbs';
import { usePlaceSearch } from '@/viewModels/usePlaceSearch';
import { pickImageFromLibrary } from '@/models/image-picker';
import { uploadPhoto } from '@/models/upload';
import { colors, fonts } from '@/views/theme';

type LocationChoice = {
  name: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
};

type CrumbDraft = { crumbId: string; location: LocationChoice; note: string };

function cityFromAddress(address: string) {
  const parts = address.split(',').map((part) => part.trim()).filter(Boolean);
  return parts.length >= 3 ? parts[parts.length - 3] : parts[0] ?? '';
}

export default function EditLocationView() {
  const { stop: stopParam } = useLocalSearchParams<{ stop?: string }>();
  const stopId = Array.isArray(stopParam) ? stopParam[0] : stopParam;
  const { data: details, loading, reload } = usePinDetails(stopId ?? '');
  const [query, setQuery] = useState<string>();
  const [draft, setDraft] = useState<CrumbDraft>();
  const [newPhoto, setNewPhoto] = useState<{ uri: string } | null>(null);
  const [removePhotos, setRemovePhotos] = useState(false);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const currentLocation: LocationChoice | undefined = details ? {
    name: details.pin.placeName,
    city: details.pin.city,
    address: details.pin.city,
    latitude: details.pin.latitude,
    longitude: details.pin.longitude,
  } : undefined;

  const activeDraft = details && currentLocation
    ? draft?.crumbId === details.pin.id
      ? draft
      : { crumbId: details.pin.id, location: currentLocation, note: details.pin.note ?? '' }
    : undefined;
  const selected = activeDraft?.location;
  const note = activeDraft?.note ?? '';
  const updateDraft = (patch: Partial<Pick<CrumbDraft, 'location' | 'note'>>) => {
    if (!details || !currentLocation) return;
    setDraft((existing) => {
      const current = existing?.crumbId === details.pin.id
        ? existing
        : { crumbId: details.pin.id, location: currentLocation, note: details.pin.note ?? '' };
      return { ...current, ...patch };
    });
  };
  const searchQuery = query ?? currentLocation?.name ?? '';
  const { results, loading: searching } = usePlaceSearch(searchQuery);
  const selectedStop = details?.stops.find((stop) => stop.id === stopId);
  const currentPhotos = selectedStop?.photos ?? [];
  const hasPhoto = !!newPhoto || (!removePhotos && currentPhotos.length > 0);

  const choosePhoto = async () => {
    if (pickingPhoto) return;
    setPickingPhoto(true);
    setError(undefined);
    try {
      const image = await pickImageFromLibrary();
      if (image) {
        setNewPhoto({ uri: image.uri });
        setRemovePhotos(false);
      }
    } catch (reason) {
      console.warn(reason);
      setError('Could not open your photo library. Try again.');
    } finally {
      setPickingPhoto(false);
    }
  };

  const save = async () => {
    if (!details || !selected || saving) return;
    setSaving(true);
    setError(undefined);
    try {
      let photoIds = details.pin.photoIds;
      if (newPhoto) {
        const uploaded = await uploadPhoto(newPhoto.uri);
        photoIds = [uploaded.photoId];
      } else if (removePhotos) {
        photoIds = [];
      }
      await updateCrumb(details.pin.id, {
        placeName: selected.name,
        city: selected.city,
        latitude: selected.latitude,
        longitude: selected.longitude,
        note: note.trim() || null,
        photoIds,
      });
      await reload();
      router.back();
    } catch (reason) {
      console.warn(reason);
      setError(reason instanceof Error ? reason.message : 'Could not save this crumb. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const searchResults: LocationChoice[] = results.map((place) => ({
    name: place.name,
    city: cityFromAddress(place.address),
    address: place.address || place.category,
    latitude: place.latitude,
    longitude: place.longitude,
  }));

  return (
    <Screen
      edge="safeArea"
      topOffset={24}
      paddingHorizontal={24}
      footer={(
        <View style={styles.actions}>
          <Button label="Cancel" variant="secondary" fill onPress={() => router.back()} />
          <Button label={saving ? 'Saving…' : 'Save changes'} fill disabled={!details || !selected || saving || pickingPhoto} onPress={() => void save()} />
        </View>
      )}
    >
      <PageHeader
        back={{ label: 'Crumb' }}
        title={{ title: 'Edit this crumb.', fontSize: 44, lineHeight: 49.28 }}
        subtitle={details ? `${formatLoggedDay(details.date)} · ${details.pin.city}` : loading ? 'Loading crumb…' : 'Edit location, photo, and note'}
        style={styles.header}
      />

      <View style={styles.content}>
        <SectionHeading label="location" fontSize={19} ruleOpacity={0.6} />
        <SearchField value={searchQuery} onChangeText={setQuery} placeholder="Search a place" />
        {selected ? (
          <>
            <LocationMap latitude={selected.latitude} longitude={selected.longitude} name={selected.name} style={styles.map} />
            <Card>
              <Text style={styles.selectedName}>{selected.name}</Text>
              <Caption>{selected.address || selected.city}</Caption>
            </Card>
          </>
        ) : <Caption>{loading ? 'Loading this crumb…' : 'Location unavailable.'}</Caption>}
        {searchResults
          .filter((place) => place.name !== selected?.name || place.city !== selected?.city)
          .slice(0, 5)
          .map((place, index) => (
            <Button
              key={`${place.name}-${place.city}-${index}`}
              label={`${place.name} · ${place.address}`}
              variant="secondary"
              onPress={() => { updateDraft({ location: place }); setQuery(place.name); }}
            />
          ))}
        {searching && <Caption>Searching places…</Caption>}

        <SectionHeading label="photo" fontSize={19} ruleOpacity={0.6} />
        {newPhoto ? (
          <Photo photo={{ source: { uri: newPhoto.uri } }} style={styles.photo} />
        ) : !removePhotos && currentPhotos[0] ? (
          <Photo photo={currentPhotos[0]} style={styles.photo} />
        ) : <Caption>No photo attached.</Caption>}
        {currentPhotos.length > 1 && !newPhoto && !removePhotos && <Caption>{currentPhotos.length} photos are attached. Replacing the photo will use the new selection.</Caption>}
        <View style={styles.photoActions}>
          <Button label={pickingPhoto ? 'Opening library…' : hasPhoto ? 'Replace photo' : 'Add photo'} variant="secondary" onPress={() => void choosePhoto()} disabled={pickingPhoto || saving} />
          {hasPhoto && <Button label="Remove photo" variant="secondary" onPress={() => { setNewPhoto(null); setRemovePhotos(true); }} disabled={saving} />}
        </View>

        <SectionHeading label="note" fontSize={19} ruleOpacity={0.6} />
        <TextField label="A note" value={note} onChangeText={(value) => updateDraft({ note: value })} placeholder="What do you want to remember?" multiline />
        {error ? <Caption>{error}</Caption> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: 24 },
  content: { gap: 20 },
  map: { height: 190, overflow: 'hidden', borderRadius: 12, backgroundColor: colors.paper },
  selectedName: { fontFamily: fonts.display, fontSize: 23, lineHeight: 27, color: colors.ink },
  photo: { height: 240, borderRadius: 12 },
  photoActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', gap: 10 },
});
