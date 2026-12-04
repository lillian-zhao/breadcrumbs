import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { PlaceSearchResult } from '@/models/api/places';
import { colors, fonts, radii } from '@/views/theme';

type Props = {
  results: PlaceSearchResult[];
  loading: boolean;
  onSelect: (place: PlaceSearchResult) => void;
};

/**
 * Live search suggestions shown under a search field, like Google Maps.
 * Render it inside a container with `position: 'relative'` and a high `zIndex`
 * so it floats over the content below.
 */
export function PlaceSearchDropdown({ results, loading, onSelect }: Props) {
  return (
    <View style={styles.dropdown}>
      {results.length === 0 ? (
        <View style={styles.status}>
          {loading ? <ActivityIndicator color={colors.bark} /> : null}
          <Text style={styles.statusText}>{loading ? 'Searching places…' : 'No places found'}</Text>
        </View>
      ) : (
        // "handled" lets the first tap pick a result instead of only closing the keyboard.
        <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {results.map((place, index) => (
            <Pressable
              key={place.id || `${place.name}-${index}`}
              onPress={() => onSelect(place)}
              style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${place.name}, ${place.address}`}
            >
              <Image source={require('@assets/icons/map-pin-row.svg')} style={styles.icon} />
              <View style={styles.text}>
                <Text style={styles.name} numberOfLines={1}>{place.name}</Text>
                {place.address ? <Text style={styles.address} numberOfLines={1}>{place.address}</Text> : null}
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 6,
    maxHeight: 300,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.sand,
    borderRadius: radii.card,
    backgroundColor: colors.cream,
    // Android needs elevation to draw above later siblings; iOS uses the shadow.
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.sand,
  },
  pressed: {
    backgroundColor: colors.paper,
  },
  icon: {
    width: 18,
    height: 18,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  name: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.ink,
  },
  address: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.caption,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  statusText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.caption,
  },
});
