import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fonts, radii } from '@/views/theme';

type Place = {
  id: string;
  title: string;
  subtitle: string;
};

type Props = {
  places: Place[];
  loading: boolean;
  onSelect: (id: string) => void;
};

/** Search matches that hang from the place field, instead of a list under the map. */
export function PlaceSuggestions({ places, loading, onSelect }: Props) {
  return (
    <View style={styles.menu}>
      {loading && places.length === 0 ? (
        <Text style={styles.status}>Searching…</Text>
      ) : places.length === 0 ? (
        <Text style={styles.status}>No places match that search.</Text>
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled style={styles.list}>
          {places.map((place) => (
            <Pressable
              key={place.id}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              onPress={() => onSelect(place.id)}
              accessibilityRole="button"
              accessibilityLabel={`${place.title}, ${place.subtitle}`}
            >
              <Text numberOfLines={1} style={styles.title}>{place.title}</Text>
              {place.subtitle ? <Text numberOfLines={1} style={styles.subtitle}>{place.subtitle}</Text> : null}
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  menu: {
    borderWidth: 1,
    borderColor: colors.sand,
    borderRadius: radii.control,
    backgroundColor: colors.cream,
    overflow: 'hidden',
  },
  list: {
    maxHeight: 220,
  },
  row: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.sand,
  },
  pressed: {
    backgroundColor: colors.toastWash,
  },
  title: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.ink,
  },
  subtitle: {
    marginTop: 2,
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.caption,
  },
  status: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.caption,
  },
});
