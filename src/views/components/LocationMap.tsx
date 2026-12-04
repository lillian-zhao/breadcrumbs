import { AppleMaps, GoogleMaps } from 'expo-maps';
import { useCallback, useState } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { emptyPhoto } from '@/models/photos';
import type { Photo } from '@/models/types';
import { colors } from '@/views/theme';

import { MapPinStudio, type MapPinImage } from './MapPinStudio';
import { appleMapProperties, appleMapUi, googleMapProperties, googleMapUi } from './map-style';

const PITTSBURGH = { latitude: 40.4406, longitude: -79.9959 };

type Props = {
  /** Latitude of the pin; falls back to Pittsburgh when missing or 0. */
  latitude?: number | null;
  /** Longitude of the pin; falls back to Pittsburgh when missing or 0. */
  longitude?: number | null;
  /** Optional title for the pin's callout. */
  name?: string;
  /** Picture drawn in the pin. Matches the Mine map when this is the crumb photo. */
  photo?: Photo;
  style?: StyleProp<ViewStyle>;
};

/**
 * A real map (Apple Maps on iOS, Google Maps on Android) centered on a single
 * pin. It re-centers when the coordinates change (via a remount), so it
 * follows a place search. The pin is the same size as the Mine map.
 */
export function LocationMap({ latitude, longitude, name, photo, style }: Props) {
  const hasCoordinates =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    !(latitude === 0 && longitude === 0);

  const coordinates = hasCoordinates
    ? { latitude: latitude as number, longitude: longitude as number }
    : PITTSBURGH;

  const cameraPosition = { coordinates, zoom: 14 };
  const [pinImage, setPinImage] = useState<MapPinImage>();
  const rememberPin = useCallback((_id: string, image: MapPinImage) => {
    setPinImage((current) => (current?.uri === image.uri ? current : image));
  }, []);

  const pin = pinImage
    ? {
        id: 'place',
        title: name,
        coordinates,
        icon: pinImage.icon,
        anchor: { x: 0.5, y: 1 },
      }
    : undefined;

  // Remount on coordinate change so the map re-centers on the newly selected
  // place instead of keeping its previous viewport.
  const key = coordinates.latitude.toFixed(4) + ',' + coordinates.longitude.toFixed(4);
  const map = Platform.OS === 'ios' ? (
    <AppleMaps.View
      style={StyleSheet.absoluteFill}
      cameraPosition={cameraPosition}
      colorScheme={AppleMaps.MapColorScheme.LIGHT}
      properties={appleMapProperties}
      uiSettings={appleMapUi}
      annotations={pin ? [pin] : []}
    />
  ) : (
    <GoogleMaps.View
      style={StyleSheet.absoluteFill}
      cameraPosition={cameraPosition}
      colorScheme={GoogleMaps.MapColorScheme.LIGHT}
      properties={googleMapProperties}
      uiSettings={googleMapUi}
      markers={pin ? [{ ...pin, anchor: { x: 0.5, y: 1 } }] : []}
    />
  );

  return (
    <View key={key} style={style}>
      <MapPinStudio
        people={[{ id: 'place', photo: photo ?? emptyPhoto, color: colors.crumb }]}
        onPin={rememberPin}
      />
      {map}
    </View>
  );
}
