import { StyleSheet, Text } from 'react-native';

import { Card, Caption, ListRow, Photo as PhotoView } from '@/views/components/ui';
import type { Photo } from '@/models/types';
import { colors, fonts } from '@/views/theme';

type Props = {
  photo: Photo;
  placeName: string;
  city: string;
  time: string;
  note: string | null;
};

/** Shared photo, note, and place presentation for a crumb's detail screens. */
export function CrumbMemory({ photo, placeName, city, time, note }: Props) {
  return (
    <>
      {photo.source ? <PhotoView photo={photo} style={styles.hero} /> : <Caption>No picture.</Caption>}
      <Caption>{time} · {city}</Caption>
      <Card>
        <Text style={styles.note}>{note || 'No note added.'}</Text>
        <ListRow title={placeName} subtitle={`${city} · ${time}`} />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { height: 284 },
  note: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    color: colors.ink,
  },
});
