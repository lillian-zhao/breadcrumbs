import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AppleMaps, GoogleMaps } from 'expo-maps';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { emptyPhoto } from '@/models/photos';
import type { Photo } from '@/models/types';
import { useFriendsMapCrumbs, useMyCrumbs } from '@/viewModels/crumbs';
import { useCurrentUser } from '@/viewModels/users';
import { Avatar, Caption } from '@/views/components/ui';
import { colors, fonts } from '@/views/theme';

import type { FriendMapCrumb, MapCrumb } from '@/viewModels/crumbs';

import { appleMapProperties, appleMapUi, googleMapProperties, googleMapUi } from './map-style';
import { MapPinStudio, mapPinDisplaySize, type MapPinImage, type MapPinPerson } from './MapPinStudio';

type Variant = 'mine' | 'friends' | 'all' | 'friend';

const EMPTY_FRIEND_CRUMBS: FriendMapCrumb[] = [];
const FRIEND_PIN_COLORS = [
  '#D94F40',
  '#3366CC',
  '#23836B',
  '#8B5CC7',
  '#D18A16',
  '#C44783',
  '#5B7284',
  '#4F8A3B',
  '#B83B66',
  '#168C9B',
  '#7560A8',
  '#A35C25',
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
  ownerId?: string;
  /** Key in `pinImages` / `scaledPins` for this marker’s face. */
  iconId?: string;
  icon?: MapPinImage;
};

const DEFAULT_CENTER = { latitude: 40.4406, longitude: -79.9959 };

/** Real map (Apple Maps on iOS, Google Maps on Android) with crumb markers. */
export function DayMap({ variant = 'mine', friendId, onSelectPin, crumbs, fromDate, toDate }: Props) {
  const isIOSBefore18 = Platform.OS === 'ios' && Number(Platform.Version) < 18;
  const { data: currentUser, loading: userLoading } = useCurrentUser();
  const needsOwnCrumbs = !crumbs && (variant === 'mine' || variant === 'all');
  const needsFriendCrumbs = variant === 'friends' || variant === 'all' || variant === 'friend';
  const { data: myCrumbs = [], loading: myLoading } = useMyCrumbs(needsOwnCrumbs);
  const { data: friendsCrumbs = EMPTY_FRIEND_CRUMBS, loading: friendsLoading } = useFriendsMapCrumbs(
    variant === 'friend' ? friendId : undefined,
    needsFriendCrumbs,
  );
  const [pinImages, setPinImages] = useState<Record<string, MapPinImage>>({});
  const [scaledPins, setScaledPins] = useState<Record<string, MapPinImage>>({});
  const [cameraZoom, setCameraZoom] = useState(12);
  const [legendExpanded, setLegendExpanded] = useState(true);
  const [compatibleMaps, setCompatibleMaps] = useState<typeof import('react-native-maps')>();
  const scaleRequest = useRef(0);
  const rememberPin = useCallback((id: string, image: MapPinImage) => {
    setPinImages((current) => (current[id]?.uri === image.uri ? current : { ...current, [id]: image }));
  }, []);
  const pinSize = useMemo(() => mapPinDisplaySize(cameraZoom), [cameraZoom]);
  const updateZoom = useCallback((zoom: number) => {
    setCameraZoom((current) => (Math.abs(current - zoom) < 0.2 ? current : zoom));
  }, []);

  useEffect(() => {
    const entries = Object.entries(pinImages);
    if (entries.length === 0) {
      setScaledPins({});
      return;
    }
    const requestId = ++scaleRequest.current;
    let cancelled = false;
    void Promise.all(
      entries.map(async ([id, image]) => {
        const scaled = await scaleMapPin(image.uri, pinSize.width, pinSize.height);
        return [id, scaled] as const;
      }),
    )
      .then((scaled) => {
        if (cancelled || requestId !== scaleRequest.current) return;
        setScaledPins(Object.fromEntries(scaled));
      })
      .catch((error) => {
        console.warn('[DayMap] Could not scale map pins for zoom', error);
      });
    return () => {
      cancelled = true;
    };
  }, [pinImages, pinSize.width, pinSize.height]);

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

  const friendRecords = [...new Map(friendsCrumbs.map((crumb) => [crumb.friendId, crumb])).values()]
    .map((crumb) => ({ id: crumb.friendId, name: crumb.friendName, avatar: crumb.avatar }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const friendColorIndices = Object.fromEntries(friendRecords.map((friend, index) => [friend.id, index % FRIEND_PIN_COLORS.length]));
  const legendEntries = friendRecords
    .filter((friend) => friendsCrumbs.some((crumb) => crumb.friendId === friend.id && isInDateRange(crumb.visitedAt, fromDate, toDate)))
    .map((friend) => ({ ...friend, color: FRIEND_PIN_COLORS[friendColorIndices[friend.id]] }));

  const ownCrumbs = (variant === 'mine' || variant === 'all')
    ? (crumbs ?? myCrumbs).filter((crumb) => isInDateRange(crumb.visitedAt, fromDate, toDate))
    : [];

  const people: MapPinPerson[] = [];
  if (variant === 'mine') {
    for (const crumb of ownCrumbs) {
      people.push({ id: crumb.id, photo: crumb.photo ?? emptyPhoto, color: colors.crumb });
    }
  } else if (variant === 'all' && currentUser) {
    people.push({ id: currentUser.id, photo: currentUser.avatar, color: colors.crumb });
  }
  if (variant !== 'mine') {
    for (const friend of legendEntries) {
      people.push({ id: friend.id, photo: friend.avatar, color: friend.color });
    }
  }

  let pins: Pin[] = [];
  if (variant === 'mine' || variant === 'all') {
    pins = ownCrumbs.map((crumb) => {
      const iconId = variant === 'mine' ? crumb.id : currentUser?.id;
      return {
        id: crumb.id,
        crumbId: crumb.id,
        ownerId: currentUser?.id,
        title: crumb.placeName,
        snippet: crumb.city,
        latitude: crumb.latitude,
        longitude: crumb.longitude,
        iconId,
        icon: iconId ? (scaledPins[iconId] ?? pinImages[iconId]) : undefined,
      };
    });
  }
  if (variant === 'friends' || variant === 'all' || variant === 'friend') {
    pins = [...pins, ...friendsCrumbs.filter((crumb) => isInDateRange(crumb.visitedAt, fromDate, toDate)).map((crumb) => ({
      id: `${crumb.friendId}:${crumb.id}`,
      crumbId: crumb.id,
      ownerId: crumb.friendId,
      title: `${crumb.friendName} · ${crumb.placeName}`,
      snippet: crumb.city,
      latitude: crumb.latitude,
      longitude: crumb.longitude,
      friendId: crumb.friendId,
      iconId: crumb.friendId,
      icon: scaledPins[crumb.friendId] ?? pinImages[crumb.friendId],
    }))];
  }

  const crumbsLoading =
    (needsOwnCrumbs && myLoading)
    || (needsFriendCrumbs && friendsLoading)
    || (variant === 'all' && userLoading);
  const pinIdsNeeded = [...new Set(people.map((person) => person.id))];
  const pinsReady = pinIdsNeeded.every((id) => pinImages[id]);
  const mapReady = !crumbsLoading && pinsReady;

  const first = pins[0];
  const center = first ? { latitude: first.latitude, longitude: first.longitude } : DEFAULT_CENTER;
  const cameraPosition = { coordinates: center, zoom: 12 };
  const selectPin = (id?: string) => {
    const pin = pins.find((item) => item.id === id);
    if (pin) onSelectPin?.(pin.crumbId, pin.friendId);
  };
  // Never mount markers until their photo pins are ready — avoids blank/white icons.
  const drawnPins = pins.filter((pin): pin is Pin & { icon: MapPinImage } => pin.icon !== undefined);

  let map: ReactNode;
  // expo-maps only dispatches Apple marker taps on iOS 18+. Keep iOS 17 pins
  // interactive with react-native-maps, whose Marker exposes a tap callback.
  if (isIOSBefore18 && compatibleMaps) {
    const CompatibleMap = compatibleMaps.default;
    const CompatibleMarker = compatibleMaps.Marker;
    const latitudeDelta = 0.08;
    const longitudeDelta = latitudeDelta / Math.max(Math.cos((center.latitude * Math.PI) / 180), 0.2);
    map = (
      <CompatibleMap
        style={StyleSheet.absoluteFill}
        mapType="mutedStandard"
        initialRegion={{ ...center, latitudeDelta, longitudeDelta }}
        onRegionChangeComplete={(region) => updateZoom(zoomFromLatitudeDelta(region.latitudeDelta))}
      >
        {drawnPins.map((pin) => (
          <CompatibleMarker
            key={`${pin.id}:${pinSize.width}`}
            identifier={pin.id}
            coordinate={{ latitude: pin.latitude, longitude: pin.longitude }}
            title={pin.title}
            description={pin.snippet}
            image={{ uri: pin.icon.uri }}
            anchor={{ x: 0.5, y: 1 }}
            centerOffset={{ x: 0, y: -pinSize.height / 2 }}
            onPress={() => selectPin(pin.id)}
          />
        ))}
      </CompatibleMap>
    );
  } else if (Platform.OS === 'ios') {
    map = (
      <AppleMaps.View
        style={StyleSheet.absoluteFill}
        cameraPosition={cameraPosition}
        colorScheme={AppleMaps.MapColorScheme.LIGHT}
        properties={appleMapProperties}
        uiSettings={appleMapUi}
        annotations={drawnPins.map((pin) => ({
          id: pin.id,
          title: pin.title,
          coordinates: { latitude: pin.latitude, longitude: pin.longitude },
          icon: pin.icon.icon,
          anchor: { x: 0.5, y: 1 },
        }))}
        onAnnotationClick={(annotation) => selectPin(annotation.id)}
        onCameraMove={({ zoom }) => updateZoom(zoom)}
      />
    );
  } else {
    map = (
      <GoogleMaps.View
        style={StyleSheet.absoluteFill}
        cameraPosition={cameraPosition}
        colorScheme={GoogleMaps.MapColorScheme.LIGHT}
        properties={googleMapProperties}
        uiSettings={googleMapUi}
        markers={drawnPins.map((pin) => ({
          id: pin.id,
          title: pin.title,
          snippet: pin.snippet,
          coordinates: { latitude: pin.latitude, longitude: pin.longitude },
          icon: pin.icon.icon,
          anchor: { x: 0.5, y: 1 },
        }))}
        onMarkerClick={(marker) => selectPin(marker.id)}
        onCameraMove={({ zoom }) => updateZoom(zoom)}
      />
    );
  }

  return (
    <View style={styles.container}>
      <MapPinStudio people={people} onPin={rememberPin} />
      <View style={styles.map}>{map}</View>
      {!mapReady ? <MapLoadingOverlay /> : null}
      {variant !== 'mine' && mapReady && (
        <FriendsLegend entries={legendEntries} expanded={legendExpanded} onToggle={() => setLegendExpanded((expanded) => !expanded)} />
      )}
    </View>
  );
}

async function scaleMapPin(uri: string, width: number, height: number): Promise<MapPinImage> {
  const rendered = await ImageManipulator.manipulate(uri).resize({ width, height }).renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.PNG, compress: 1 });
  const icon = await Image.loadAsync(saved.uri);
  return { icon, uri: saved.uri };
}

function zoomFromLatitudeDelta(latitudeDelta: number) {
  if (!(latitudeDelta > 0)) return 12;
  return Math.log2(360 / latitudeDelta);
}

function MapLoadingOverlay() {
  const [pulse] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={styles.loadingOverlay} pointerEvents="none">
      <Animated.View style={[styles.loadingCard, { opacity: pulse }]}>
        <ActivityIndicator color={colors.crumb} />
        <Caption>Loading map…</Caption>
      </Animated.View>
    </View>
  );
}

function FriendsLegend({
  entries,
  expanded,
  onToggle,
}: {
  entries: { id: string; name: string; color: string; avatar: Photo }[];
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
              <Avatar photo={friend.avatar} size={22} ringColor={friend.color} ringWidth={2} />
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
  map: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 234, 215, 0.82)',
  },
  loadingCard: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 22,
    paddingVertical: 18,
    borderRadius: 16,
    backgroundColor: colors.cream,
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
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  legendName: { flexShrink: 1, color: colors.ink, fontFamily: fonts.body, fontSize: 12 },
});
