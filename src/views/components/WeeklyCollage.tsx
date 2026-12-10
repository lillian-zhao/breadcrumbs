import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Photo as PhotoData } from '@/models/types';

import { Photo } from './ui';

type Frame = { top: number; left: number; width: number; height: number };

const gap = 0;
export const WEEKLY_COLLAGE_MAX_PHOTOS = 50;

/** Real photos only, filling the board. Sparse weeks expand; dense weeks grid up to 50. */
export function WeeklyCollage({ photos }: { photos: PhotoData[] }) {
  const shown = photos.filter((photo) => photo.source).slice(0, WEEKLY_COLLAGE_MAX_PHOTOS);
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
        frames[index] ? <Photo key={index} photo={photo} radius={0} style={[styles.tile, frames[index]]} /> : null,
      )}
    </View>
  );
}

function columnsFor(count: number) {
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  if (count <= 16) return 4;
  if (count <= 25) return 5;
  if (count <= 36) return 6;
  return 7;
}

function layout(count: number, width: number, height: number): Frame[] {
  if (count <= 0) return [];

  if (count === 1) return [{ top: 0, left: 0, width, height }];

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

  const cols = columnsFor(count);
  const rows = Math.ceil(count / cols);
  const rowHeight = (height - gap * (rows - 1)) / rows;
  const frames: Frame[] = [];
  let index = 0;

  for (let row = 0; row < rows; row += 1) {
    const remaining = count - index;
    const colsInRow = row === rows - 1 ? remaining : cols;
    const tileWidth = (width - gap * (colsInRow - 1)) / colsInRow;
    const top = row * (rowHeight + gap);

    for (let col = 0; col < colsInRow; col += 1) {
      frames.push({
        top,
        left: col * (tileWidth + gap),
        width: tileWidth,
        height: rowHeight,
      });
      index += 1;
    }
  }

  return frames;
}

const styles = StyleSheet.create({
  board: {
    flex: 1,
  },
  tile: {
    position: 'absolute',
  },
});
