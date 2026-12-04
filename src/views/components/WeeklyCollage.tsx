import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Photo as PhotoData } from '@/models/types';

import { Photo } from './ui';

type Frame = { top: number; left: number; width: number; height: number };

const gap = 6;

/** Up to four real photos, sized to the parent. Empty slots are not drawn. */
export function WeeklyCollage({ photos }: { photos: PhotoData[] }) {
  const shown = photos.slice(0, 4);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const frames = box.width > 0 && box.height > 0 ? layout(shown.length, box.width, box.height) : [];

  return (
    <View
      style={styles.board}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setBox((current) => (current.width === width && current.height === height ? current : { width, height }));
      }}
    >
      {shown.map((photo, index) =>
        frames[index] ? <Photo key={index} photo={photo} radius={8} style={[styles.tile, frames[index]]} /> : null,
      )}
    </View>
  );
}

function layout(count: number, width: number, height: number): Frame[] {
  if (count <= 1) return [{ top: 0, left: 0, width, height }];

  if (count === 2) {
    const tile = (width - gap) / 2;
    return [
      { top: 0, left: 0, width: tile, height },
      { top: 0, left: tile + gap, width: tile, height },
    ];
  }

  if (count === 3) {
    const topHeight = Math.round(height * 0.58);
    const bottomHeight = height - topHeight - gap;
    const tile = (width - gap) / 2;
    return [
      { top: 0, left: 0, width, height: topHeight },
      { top: topHeight + gap, left: 0, width: tile, height: bottomHeight },
      { top: topHeight + gap, left: tile + gap, width: tile, height: bottomHeight },
    ];
  }

  const tileWidth = (width - gap) / 2;
  const tileHeight = (height - gap) / 2;
  return [0, 1, 2, 3].map((index) => ({
    top: index < 2 ? 0 : tileHeight + gap,
    left: index % 2 === 0 ? 0 : tileWidth + gap,
    width: tileWidth,
    height: tileHeight,
  }));
}

const styles = StyleSheet.create({
  board: {
    flex: 1,
  },
  tile: {
    position: 'absolute',
  },
});
