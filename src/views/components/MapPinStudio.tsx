import { Image, type ImageRef } from 'expo-image';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, ClipPath, Image as SvgImage, Path } from 'react-native-svg';

import type { Photo } from '@/models/types';

const scale = 2;
export const MAP_PIN_WIDTH = 68 * scale;
export const MAP_PIN_HEIGHT = 84 * scale;

const centerX = MAP_PIN_WIDTH / 2;
const headY = 32 * scale;
const headRadius = 30 * scale;
const photoRadius = 22 * scale;
const ring = 3 * scale;
const tail = 22 * scale;
const tip = 2 * scale;

export type MapPinPerson = {
  id: string;
  photo: Photo;
  color: string;
};

export type MapPinImage = {
  icon: ImageRef;
  uri: string;
};

type SvgHandle = {
  toDataURL: (callback: (base64: string) => void, options?: { width?: number; height?: number }) => void;
};

/** Draws each person's pin offscreen and hands back a bitmap the map can use. */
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
        <HiddenPin key={`${person.id}:${photoKey(person.photo)}`} person={person} onPin={onPin} />
      ))}
    </View>
  );
}

function HiddenPin({ person, onPin }: { person: MapPinPerson; onPin: (id: string, image: MapPinImage) => void }) {
  const svgRef = useRef<SvgHandle>(null);
  const capturedRef = useRef(false);
  const href = photoHref(person.photo);

  const capture = () => {
    if (capturedRef.current) return;
    requestAnimationFrame(() => {
      svgRef.current?.toDataURL((base64) => {
        if (!base64 || capturedRef.current) return;
        capturedRef.current = true;
        const uri = `data:image/png;base64,${base64}`;
        void Image.loadAsync(uri)
          .then((icon) => onPin(person.id, { icon, uri }))
          .catch(() => {
            capturedRef.current = false;
          });
      }, { width: MAP_PIN_WIDTH, height: MAP_PIN_HEIGHT });
    });
  };

  return (
    <Svg
      ref={(node) => {
        svgRef.current = node as SvgHandle | null;
      }}
      width={MAP_PIN_WIDTH}
      height={MAP_PIN_HEIGHT}
      viewBox={`0 0 ${MAP_PIN_WIDTH} ${MAP_PIN_HEIGHT}`}
      onLayout={() => {
        if (!href) capture();
      }}
    >
      <Path
        d={`M${centerX} ${MAP_PIN_HEIGHT - tip} C${centerX} ${MAP_PIN_HEIGHT - tip} ${centerX - headRadius} ${headY + tail} ${centerX - headRadius} ${headY} A${headRadius} ${headRadius} 0 1 1 ${centerX + headRadius} ${headY} C${centerX + headRadius} ${headY + tail} ${centerX} ${MAP_PIN_HEIGHT - tip} ${centerX} ${MAP_PIN_HEIGHT - tip} Z`}
        fill={person.color}
      />
      <Circle cx={centerX} cy={headY} r={photoRadius + ring} fill="#fff9eb" />
      <Defs>
        <ClipPath id="face">
          <Circle cx={centerX} cy={headY} r={photoRadius} />
        </ClipPath>
      </Defs>
      {href ? (
        <G clipPath="url(#face)">
          <SvgImage
            href={href}
            x={centerX - photoRadius}
            y={headY - photoRadius}
            width={photoRadius * 2}
            height={photoRadius * 2}
            preserveAspectRatio="xMidYMid slice"
            onLoad={capture}
          />
        </G>
      ) : (
        <Circle cx={centerX} cy={headY} r={photoRadius} fill="#e3d9bc" />
      )}
    </Svg>
  );
}

function photoHref(photo: Photo): { uri: string } | number | null {
  const source = photo.source;
  if (!source) return null;
  if (typeof source === 'number') return source;
  if (typeof source === 'string') return { uri: source };
  if (typeof source === 'object' && 'uri' in source && typeof source.uri === 'string') return { uri: source.uri };
  return null;
}

function photoKey(photo: Photo) {
  const href = photoHref(photo);
  if (!href) return 'empty';
  return typeof href === 'number' ? `asset-${href}` : href.uri;
}

const styles = StyleSheet.create({
  studio: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 0,
  },
});
