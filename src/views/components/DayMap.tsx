import { AppleMaps, GoogleMaps } from 'expo-maps';
import { Image, type ImageRef } from 'expo-image';
import { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useFriendsMapCrumbs, useMyCrumbs } from '@/viewModels/crumbs';
import type { FriendMapCrumb, MapCrumb } from '@/viewModels/crumbs';
import { colors, fonts } from '@/views/theme';

type Variant = 'mine' | 'friends' | 'all' | 'friend';

const EMPTY_FRIEND_CRUMBS: FriendMapCrumb[] = [];
const FRIEND_PIN_STYLES = [
  { color: '#D94F40', source: require('@assets/map-pins/friend-pin-0.png') },
  { color: '#3366CC', source: require('@assets/map-pins/friend-pin-1.png') },
  { color: '#23836B', source: require('@assets/map-pins/friend-pin-2.png') },
  { color: '#8B5CC7', source: require('@assets/map-pins/friend-pin-3.png') },
  { color: '#D18A16', source: require('@assets/map-pins/friend-pin-4.png') },
  { color: '#C44783', source: require('@assets/map-pins/friend-pin-5.png') },
  { color: '#5B7284', source: require('@assets/map-pins/friend-pin-6.png') },
  { color: '#4F8A3B', source: require('@assets/map-pins/friend-pin-7.png') },
  { color: '#B83B66', source: require('@assets/map-pins/friend-pin-8.png') },
  { color: '#168C9B', source: require('@assets/map-pins/friend-pin-9.png') },
  { color: '#7560A8', source: require('@assets/map-pins/friend-pin-10.png') },
  { color: '#A35C25', source: require('@assets/map-pins/friend-pin-11.png') },
] as const;

type Props = {
  variant?: Variant;
  friendId?: string;
  onSelectPin?: (id: string, friendId?: string) => void;
  crumbs?: MapCrumb[];
  fromDate?: string;
  toDate?: string;
};

type Pin = {
  id: string;
  title: string;
  snippet: string;
  latitude: number;
  longitude: number;
  friendId?: string;
  crumbId: string;
  icon?: ImageRef;
  colorIndex?: number;
};

const DEFAULT_CENTER = { latitude: 40.4406, longitude: -79.9959 };

/** Real map (Apple Maps on iOS, Google Maps on Android) with crumb markers. */
export function DayMap({ variant = 'mine', friendId, onSelectPin, crumbs, fromDate, toDate }: Props) {
  const isIOSBefore18 = Platform.OS === 'ios' && Number(Platform.Version) < 18;
  const { data: myCrumbs = [] } = useMyCrumbs(!crumbs);
  const { data: friendsCrumbs = EMPTY_FRIEND_CRUMBS } = useFriendsMapCrumbs(
    variant === 'friend' ? friendId : undefined,
    variant === 'friends' || variant === 'all' || variant === 'friend',
  );
  const [friendPinImages, setFriendPinImages] = useState<Record<number, ImageRef>>({});
  const [legendExpanded, setLegendExpanded] = useState(true);
  const [compatibleMaps, setCompatibleMaps] = useState<typeof import('react-native-maps')>();

  useEffect(() => {
    if (!isIOSBefore18) return;
    let active = true;
    void import('react-native-maps')
      .then((mapsModule) => {
        if (active) setCompatibleMaps(mapsModule);
      })
      .catch(() => {
        // Keep the app on expo-maps until a development build includes this native module.
      });
    return () => {
      active = false;
    };
  }, [isIOSBefore18]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    void Promise.all(
      FRIEND_PIN_STYLES.map(async (pinStyle, index) => {
        try {
          const image = await Image.loadAsync(pinStyle.source, { maxWidth: 32, maxHeight: 42 });
          return [index, image] as const;
        } catch {
          return null;
        }
      }),
    ).then((results) => {
      if (!active) return;
      setFriendPinImages(Object.fromEntries(results.filter((result): result is readonly [number, ImageRef] => result !== null)));
    });

    return () => {
      active = false;
    };
  }, []);

  const friendRecords = [...new Map(friendsCrumbs.map((crumb) => [crumb.friendId, crumb.friendName])).entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const friendColorIndices = Object.fromEntries(friendRecords.map((friend, index) => [friend.id, index % FRIEND_PIN_STYLES.length]));
  const legendEntries = friendRecords
    .filter((friend) => friendsCrumbs.some((crumb) => crumb.friendId === friend.id && isInDateRange(crumb.visitedAt, fromDate, toDate)))
    .map((friend) => ({ ...friend, color: FRIEND_PIN_STYLES[friendColorIndices[friend.id]].color }));

  let pins: Pin[] = [];
  if (variant === 'mine' || variant === 'all') {
    pins = (crumbs ?? myCrumbs).filter((crumb) => isInDateRange(crumb.visitedAt, fromDate, toDate)).map((crumb) => ({
      id: crumb.id,
      crumbId: crumb.id,
      title: crumb.placeName,
      snippet: crumb.city,
      latitude: crumb.latitude,
      longitude: crumb.longitude,
    }));
  }
  if (variant === 'friends' || variant === 'all' || variant === 'friend') {
    pins = [...pins, ...friendsCrumbs.filter((crumb) => isInDateRange(crumb.visitedAt, fromDate, toDate)).map((crumb) => ({
      id: `${crumb.friendId}:${crumb.id}`,
      crumbId: crumb.id,
      title: `${crumb.friendName} · ${crumb.placeName}`,
      snippet: crumb.city,
      latitude: crumb.latitude,
      longitude: crumb.longitude,
      friendId: crumb.friendId,
      colorIndex: friendColorIndices[crumb.friendId],
      icon: friendPinImages[friendColorIndices[crumb.friendId]],
    }))];
  }

  const first = pins[0];
  const center = first ? { latitude: first.latitude, longitude: first.longitude } : DEFAULT_CENTER;
  const cameraPosition = { coordinates: center, zoom: 12 };
  const selectPin = (id?: string) => {
    const pin = pins.find((item) => item.id === id);
    if (pin) onSelectPin?.(pin.crumbId, pin.friendId);
  };

  // expo-maps only dispatches Apple marker taps on iOS 18+. Keep iOS 17 pins
  // interactive with react-native-maps, whose Marker exposes a tap callback.
  if (isIOSBefore18 && compatibleMaps) {
    // Native modules are linked into a development build, not added by a JS
    // update. Load this fallback only on iOS 17, and keep the existing map
    // usable if the currently installed binary does not include it yet.
    const CompatibleMap = compatibleMaps.default;
    const CompatibleMarker = compatibleMaps.Marker;
    const latitudeDelta = 0.08;
    const longitudeDelta = latitudeDelta / Math.max(Math.cos((center.latitude * Math.PI) / 180), 0.2);
    return (
      <View style={styles.container}>
        <CompatibleMap
          style={StyleSheet.absoluteFill}
          initialRegion={{ ...center, latitudeDelta, longitudeDelta }}
        >
          {pins.map((pin) => (
            <CompatibleMarker
              key={pin.id}
              identifier={pin.id}
              coordinate={{ latitude: pin.latitude, longitude: pin.longitude }}
              title={pin.title}
              description={pin.snippet}
              pinColor={pin.friendId ? FRIEND_PIN_STYLES[pin.colorIndex ?? 0].color : undefined}
              onPress={() => selectPin(pin.id)}
            />
          ))}
        </CompatibleMap>
        {variant !== 'mine' && <FriendsLegend entries={legendEntries} expanded={legendExpanded} onToggle={() => setLegendExpanded((expanded) => !expanded)} />}
      </View>
    );
  }

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.container}>
        <AppleMaps.View
          style={StyleSheet.absoluteFill}
          cameraPosition={cameraPosition}
          markers={pins.map((pin) => ({
            id: pin.id,
            title: pin.title,
            coordinates: { latitude: pin.latitude, longitude: pin.longitude },
            tintColor: pin.friendId ? FRIEND_PIN_STYLES[pin.colorIndex ?? 0].color : undefined,
          }))}
          onMarkerClick={(marker) => selectPin(marker.id)}
        />
        {variant !== 'mine' && <FriendsLegend entries={legendEntries} expanded={legendExpanded} onToggle={() => setLegendExpanded((expanded) => !expanded)} />}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <GoogleMaps.View
        style={StyleSheet.absoluteFill}
        cameraPosition={cameraPosition}
        markers={pins.map((pin) => ({
          id: pin.id,
          title: pin.title,
          snippet: pin.snippet,
          coordinates: { latitude: pin.latitude, longitude: pin.longitude },
          icon: pin.icon,
          anchor: pin.icon ? { x: 0.5, y: 1 } : undefined,
        }))}
        onMarkerClick={(marker) => selectPin(marker.id)}
      />
      {variant !== 'mine' && <FriendsLegend entries={legendEntries} expanded={legendExpanded} onToggle={() => setLegendExpanded((expanded) => !expanded)} />}
    </View>
  );
}

function FriendsLegend({
  entries,
  expanded,
  onToggle,
}: {
  entries: { id: string; name: string; color: string }[];
  expanded: boolean;
  onToggle: () => void;
}) {
  if (entries.length === 0) return null;
  return (
    <View style={styles.legend}>
      <Pressable
        style={styles.legendHeader}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} friends map legend`}
      >
        <Text style={styles.legendTitle}>Friends</Text>
        <Text style={styles.legendChevron}>{expanded ? '⌃' : '⌄'}</Text>
      </Pressable>
      {expanded && (
        <ScrollView style={styles.legendList} nestedScrollEnabled>
          {entries.map((friend) => (
            <View key={friend.id} style={styles.legendRow}>
              <View style={[styles.legendDot, { backgroundColor: friend.color }]} />
              <Text numberOfLines={1} style={styles.legendName}>{friend.name}</Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function isInDateRange(date: Date, fromDate?: string, toDate?: string) {
  const from = parseDate(fromDate);
  const to = parseDate(toDate);
  const dayAfterTo = to ? new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1) : undefined;
  return (!from || date >= from) && (!dayAfterTo || date < dayAfterTo);
}

function parseDate(value?: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day ? undefined : date;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  legend: {
    position: 'absolute',
    zIndex: 10,
    elevation: 10,
    top: 12,
    left: 12,
    maxWidth: 190,
    minWidth: 118,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: colors.cream,
    boxShadow: '0px 2px 7px rgba(59, 42, 26, 0.22)',
  },
  legendHeader: { zIndex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 26 },
  legendTitle: { color: colors.ink, fontFamily: fonts.bodySemiBold, fontSize: 13 },
  legendChevron: { color: colors.bark, fontSize: 18, lineHeight: 20 },
  legendList: { maxHeight: 160, marginTop: 4 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 24 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendName: { flexShrink: 1, color: colors.ink, fontFamily: fonts.body, fontSize: 12 },
});
