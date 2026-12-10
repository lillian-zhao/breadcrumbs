import { Image, type ImageRef } from 'expo-image';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { Photo } from '@/models/types';

// Capture large enough that zoomed-in map markers stay sharp when scaled down from this master.
const scale = 3;
export const MAP_PIN_WIDTH = 56 * scale;
export const MAP_PIN_HEIGHT = 68 * scale;

/** Marker pixel size for a camera zoom level (bigger when zoomed in). */
export function mapPinDisplaySize(zoom: number) {
  const z = Number.isFinite(zoom) ? zoom : 12;
  let factor = 0.45;
  if (z >= 17) factor = 1;
  else if (z >= 15) factor = 0.82;
  else if (z >= 13) factor = 0.64;
  else if (z >= 11) factor = 0.52;
  return {
    width: Math.max(36, Math.round(MAP_PIN_WIDTH * factor)),
    height: Math.max(44, Math.round(MAP_PIN_HEIGHT * factor)),
  };
}

const headSize = 48 * scale;
const photoSize = 40 * scale;
const ring = (headSize - photoSize) / 2;
const tipHeight = 14 * scale;
const tipWidth = 18 * scale;

export type MapPinPerson = {
  id: string;
  photo: Photo;
  color: string;
};

export type MapPinImage = {
  icon: ImageRef;
  uri: string;
};

/** Renders pins with expo-image (same path as avatars), then snapshots them for map markers. */
export function MapPinStudio({
  people,
  onPin,
}: {
  people: MapPinPerson[];
  onPin: (id: string, image: MapPinImage) => void;
}) {
  return (
    <View pointerEvents="none" collapsable={false} style={styles.studio}>
      {people.map((person) => (
        <HiddenPin key={`${person.id}:${photoKey(person.photo)}:${person.color}`} person={person} onPin={onPin} />
      ))}
    </View>
  );
}

function HiddenPin({ person, onPin }: { person: MapPinPerson; onPin: (id: string, image: MapPinImage) => void }) {
  const viewRef = useRef<ComponentRef<typeof View>>(null);
  const capturedRef = useRef(false);
  const source = photoSource(person.photo);
  const [photoSettled, setPhotoSettled] = useState(!source);

  useEffect(() => {
    if (!photoSettled || capturedRef.current) return;
    let active = true;
    const timer = setTimeout(() => {
      void (async () => {
        if (!active || capturedRef.current || !viewRef.current) return;
        try {
          const uri = await captureRef(viewRef, {
            format: 'png',
            quality: 1,
            result: 'tmpfile',
            width: MAP_PIN_WIDTH,
            height: MAP_PIN_HEIGHT,
          });
          if (!active || capturedRef.current) return;
          const icon = await Image.loadAsync(uri);
          if (!active || capturedRef.current) return;
          capturedRef.current = true;
          onPin(person.id, { icon, uri });
        } catch (error) {
          console.warn('[MapPin] Snapshot failed', person.id, error);
        }
      })();
    }, 32);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [photoSettled, onPin, person.id]);

  // If a remote photo never loads, still snapshot the empty face so the map can finish loading.
  useEffect(() => {
    if (!source || photoSettled) return;
    const timeout = setTimeout(() => setPhotoSettled(true), 6000);
    return () => clearTimeout(timeout);
  }, [source, photoSettled]);

  return (
    <View
      ref={viewRef}
      collapsable={false}
      style={[styles.pin, { width: MAP_PIN_WIDTH, height: MAP_PIN_HEIGHT }]}
    >
      <View style={[styles.head, { width: headSize, height: headSize, borderRadius: headSize / 2, backgroundColor: person.color, padding: ring }]}>
        {source ? (
          <Image
            source={source}
            style={{ width: photoSize, height: photoSize, borderRadius: photoSize / 2, backgroundColor: '#e3d9bc' }}
            contentFit="cover"
            onLoad={() => setPhotoSettled(true)}
            onError={() => setPhotoSettled(true)}
          />
        ) : (
          <View style={{ width: photoSize, height: photoSize, borderRadius: photoSize / 2, backgroundColor: '#e3d9bc' }} />
        )}
      </View>
      <View
        style={[
          styles.tip,
          {
            borderLeftWidth: tipWidth / 2,
            borderRightWidth: tipWidth / 2,
            borderTopWidth: tipHeight,
            borderTopColor: person.color,
            marginTop: -2 * scale,
          },
        ]}
      />
    </View>
  );
}

function photoSource(photo: Photo): { uri: string } | number | null {
  const source = photo.source;
  if (!source) return null;
  if (typeof source === 'number') return source;
  if (typeof source === 'string') return { uri: source };
  if (typeof source === 'object' && 'uri' in source && typeof source.uri === 'string') return { uri: source.uri };
  return null;
}

function photoKey(photo: Photo) {
  const source = photoSource(photo);
  if (!source) return 'empty';
  return typeof source === 'number' ? `asset-${source}` : source.uri;
}

const styles = StyleSheet.create({
  studio: {
    // Keep on-screen under the map so Android can snapshot real pixels (offscreen captures are blank).
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 0,
  },
  pin: {
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  head: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tip: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderStyle: 'solid',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
});
