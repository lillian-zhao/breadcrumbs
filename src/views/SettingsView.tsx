import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { requestPermissionsAsync } from 'expo-media-library/next';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LocationMap } from '@/views/components/LocationMap';
import { Avatar, BackButton, Button, Caption, Card, Divider, HeroTitle, ListRow, Pill, Screen, SearchField, SectionHeading, SegmentedControl, Toggle } from '@/views/components/ui';
import type { Preferences } from '@/models/api';
import { emptyPhoto } from '@/models/photos';
import { updatePreferences, usePreferences } from '@/viewModels/settings';
import { useCurrentUser } from '@/viewModels/users';
import { usePlaceSearch } from '@/viewModels/usePlaceSearch';
import {
  defaultAutoCrumbConfig,
  getAutoCrumbConfig,
  resetAutoCrumbSession,
  startAutoCrumbTracking,
  stopAutoCrumbTracking,
  updateAutoCrumbConfig,
  type AutoCrumbZone,
} from '@/models/auto-crumbs';
import { ensureAutoCrumbNotificationPermission } from '@/models/auto-crumb-notifications';
import { colors, fonts, shadows } from '@/views/theme';
import { useSession } from '@/viewModels/SessionContext';

type SettingsTab = 'general' | 'sharing' | 'auto';
type ZoneLocation = { name: string; latitude: number; longitude: number };

const toggles: { key: 'notifications' | 'locationServices' | 'weeklyEmail' | 'darkMode'; title: string; subtitle: string }[] = [
  { key: 'notifications', title: 'notifications', subtitle: 'crumbs from friends, weekly wrapped' },
  { key: 'locationServices', title: 'location services', subtitle: 'used to tag crumbs automatically' },
  { key: 'weeklyEmail', title: 'weekly wrapped email', subtitle: 'receive a digest every sunday' },
  { key: 'darkMode', title: 'dark mode', subtitle: 'easier on the eyes at night' },
];

export default function SettingsView() {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<SettingsTab>('general');
  const { data: currentUser } = useCurrentUser();
  const { signOut, replayOnboarding } = useSession();
  const [tourError, setTourError] = useState('');
  const [showSignOut, setShowSignOut] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const { data: saved } = usePreferences();
  // Local edits layered over what's saved, so toggles respond before the write lands.
  // A failed write rolls its edit back.
  const [edits, setEdits] = useState<Partial<Preferences>>({});
  const [zoneQuery, setZoneQuery] = useState('');
  const [zoneLocation, setZoneLocation] = useState<ZoneLocation | null>(null);
  const [zoneRadius, setZoneRadius] = useState(150);
  const [autoBusy, setAutoBusy] = useState(false);
  const [autoError, setAutoError] = useState('');
  const [photoPermission, setPhotoPermission] = useState<boolean | null>(null);
  const [autoConfig, setAutoConfig] = useState(defaultAutoCrumbConfig);
  const [autoConfigReady, setAutoConfigReady] = useState(false);
  const { results: placeResults, loading: searchingPlaces } = usePlaceSearch(zoneQuery);
  const savedAutoCrumbsEnabled = saved?.autoCrumbsEnabled;
  useEffect(() => {
    if (savedAutoCrumbsEnabled === undefined) return;
    let active = true;
    getAutoCrumbConfig()
      .then((config) => {
        if (active) setAutoConfig({ ...config, enabled: savedAutoCrumbsEnabled });
      })
      .catch((error) => console.warn('Could not load automatic crumb settings.', error))
      .finally(() => {
        if (active) setAutoConfigReady(true);
      });
    return () => {
      active = false;
    };
  }, [savedAutoCrumbsEnabled]);
  const preferences: Preferences = {
    notifications: true,
    locationServices: true,
    weeklyEmail: false,
    darkMode: false,
    autoCrumbsEnabled: false,
    ...saved,
    ...edits,
  };

  const setPreference = (key: 'notifications' | 'locationServices' | 'weeklyEmail' | 'darkMode', value: boolean) => {
    setEdits((current) => ({ ...current, [key]: value }));
    updatePreferences({ [key]: value }).catch((error) => {
      console.warn(error);
      setEdits((current) => ({ ...current, [key]: !value }));
    });
  };

  const confirmSignOut = async () => {
    setSignOutBusy(true);
    setSignOutError('');
    try {
      await signOut();
      setShowSignOut(false);
    } catch {
      setSignOutError('Could not sign out. Please try again.');
      setSignOutBusy(false);
    }
  };

  const saveAutoPreferences = async (patch: Partial<typeof autoConfig>) => {
    const before = autoConfig;
    setAutoConfig((current) => ({ ...current, ...patch }));
    try {
      const next = await updateAutoCrumbConfig(patch);
      setAutoConfig(next);
      setAutoError('');
    } catch (error) {
      setAutoConfig(before);
      throw error;
    }
  };

  const setAutoEnabled = async (enabled: boolean) => {
    setAutoBusy(true);
    setAutoError('');
    try {
      if (enabled) {
        if (Platform.OS === 'web') throw new Error('Automatic crumbs are available in the iOS and Android apps.');
        await resetAutoCrumbSession();
        await saveAutoPreferences({ enabled: true });
        try {
          const photos = await requestPermissionsAsync(false, ['photo']);
          setPhotoPermission(photos.status === 'granted');
          const notificationsAllowed = await ensureAutoCrumbNotificationPermission();
          if (!notificationsAllowed) {
            console.warn('[AutoCrumb] Notification permission was not granted; crumbs will still save.');
          }
          await startAutoCrumbTracking();
          await updatePreferences({ autoCrumbsEnabled: true });
        } catch (error) {
          await stopAutoCrumbTracking().catch(() => undefined);
          await saveAutoPreferences({ enabled: false });
          throw error;
        }
      } else {
        await updatePreferences({ autoCrumbsEnabled: false });
        await stopAutoCrumbTracking();
        await resetAutoCrumbSession();
        await saveAutoPreferences({ enabled: false });
      }
    } catch (error) {
      setAutoError(error instanceof Error ? error.message : 'Could not update automatic crumbs.');
    } finally {
      setAutoBusy(false);
    }
  };

  const useCurrentZoneLocation = async () => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') throw new Error('Allow location access to add a zone near you.');
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const addresses = await Location.reverseGeocodeAsync(position.coords).catch(() => []);
      const address = addresses[0];
      setZoneLocation({
        name: address?.name || address?.street || address?.district || address?.city || 'Current location',
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
      setAutoError('');
    } catch (error) {
      setAutoError(error instanceof Error ? error.message : 'Could not find your location.');
    }
  };

  const addZone = async () => {
    if (!zoneLocation) return;
    const zone: AutoCrumbZone = {
      id: `zone_${zoneLocation.latitude}_${zoneLocation.longitude}_${zoneRadius}`,
      ...zoneLocation,
      radiusMeters: zoneRadius,
    };
    try {
      await saveAutoPreferences({ zones: [...autoConfig.zones, zone] });
      setZoneLocation(null);
      setZoneQuery('');
    } catch (error) {
      setAutoError(error instanceof Error ? error.message : 'Could not save this zone.');
    }
  };

  const removeZone = (zoneId: string) => {
    saveAutoPreferences({ zones: autoConfig.zones.filter((zone) => zone.id !== zoneId) }).catch((error) => {
      setAutoError(error instanceof Error ? error.message : 'Could not remove this zone.');
    });
  };

  return (
    <Screen topOffset={-14} paddingHorizontal={34}>
      <BackButton iconSize={16} style={styles.back} />

      <HeroTitle title="Profile" height={90} ornamentsLeft={275} style={styles.title} />
      <Text style={styles.subtitle}>profile settings</Text>

      <SegmentedControl
        variant="track"
        segments={[
          { value: 'general', label: 'general' },
          { value: 'sharing', label: 'sharing\npermissions' },
          { value: 'auto', label: 'auto crumbs' },
        ]}
        value={tab}
        onChange={setTab}
        style={styles.tabs}
      />

      <View style={styles.identity}>
        <Avatar
          photo={currentUser?.avatar ?? emptyPhoto}
          size={108}
          badge={
            <Pressable
              style={styles.editBadge}
              onPress={() => router.push('/edit-profile')}
              accessibilityRole="button"
              accessibilityLabel="Change profile photo"
            >
              <Image source={require('@assets/icons/edit.svg')} style={styles.editIcon} />
            </Pressable>
          }
        />
        <Text style={styles.name}>{currentUser?.name}</Text>
        <Text style={styles.handle}>{currentUser?.handle}</Text>
      </View>

      {tab === 'general' ? (
        <>
          <Divider tone="toast" />
          <ListRow
            variant="settings"
            title="edit profile"
            subtitle="name, bio, profile photo"
            onPress={() => router.push('/edit-profile')}
          />
          {toggles.map((setting) => (
            <ListRow
              key={setting.key}
              variant="settings"
              title={setting.title}
              subtitle={setting.subtitle}
              trailing={
                <Toggle
                  value={preferences[setting.key]}
                  onValueChange={(value) => setPreference(setting.key, value)}
                  accessibilityLabel={setting.title}
                />
              }
            />
          ))}
          <ListRow
            variant="settings"
            title="linked accounts"
            subtitle="instagram, google, apple"
            onPress={() => router.push('/linked-accounts')}
          />
          <ListRow
            variant="settings"
            title="privacy"
            subtitle="blocked users, data & activity"
            onPress={() => router.push('/blocked' as Href)}
          />
          <ListRow
            variant="settings"
            title="replay the tour"
            subtitle="walk through the first-day guide again"
            onPress={() => {
              setTourError('');
              replayOnboarding().catch(() => setTourError('Could not start the tour. Try again.'));
            }}
          />
          {tourError ? <Caption>{tourError}</Caption> : null}

          <View style={styles.accountActions}>
            <Pressable
              onPress={() => setShowSignOut(true)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.accountBubble, styles.signOutBubble, pressed && styles.bubblePressed]}
            >
              <Text style={styles.signOut}>sign out</Text>
            </Pressable>
            {/* Destructive action: filled red so it can't be mistaken for sign out. */}
            <Pressable
              onPress={() => router.push('/delete-account' as Href)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.accountBubble, styles.deleteBubble, pressed && styles.bubblePressed]}
            >
              <Text style={styles.deleteAccount}>delete account</Text>
            </Pressable>
          </View>
        </>
      ) : tab === 'sharing' ? (
        <>
          <Divider tone="toast" />
          <ListRow
            variant="settings"
            title="profile visibility"
            subtitle="who can find you on crumbs"
            onPress={() => router.push('/visibility' as Href)}
          />
          <ListRow
            variant="settings"
            title="share my location"
            subtitle="friends can see where you are today"
            trailing={
              <Toggle
                value={preferences.locationServices}
                onValueChange={(value) => setPreference('locationServices', value)}
                accessibilityLabel="share my location"
              />
            }
          />
          <ListRow
            variant="settings"
            title="blocked users"
            subtitle="people who can’t see your crumbs"
            onPress={() => router.push('/blocked' as Href)}
          />
        </>
      ) : (
        <View style={styles.autoSettings}>
          <Divider tone="toast" />
          <SectionHeading label="automatic private crumbs" fontSize={19} ruleOpacity={0.6} />
          <Card style={styles.autoCard}>
            <View style={styles.autoRow}>
              <View style={styles.autoCopy}>
                <Text style={styles.autoTitle}>create crumbs from long stays</Text>
                <Caption>Breadcrumbs checks your location in the background. After you stay put for the time below, it saves a private crumb when you leave and checks the full stay for photos.</Caption>
              </View>
              <Toggle
                value={autoConfig.enabled}
                onValueChange={(value) => {
                  if (autoConfigReady && !autoBusy) setAutoEnabled(value);
                }}
                accessibilityLabel="create private crumbs automatically"
              />
            </View>
          </Card>

          <View style={styles.settingGroup}>
            <Text style={styles.settingTitle}>time at a place</Text>
            <View style={styles.optionRow}>
              {[5, 30, 60, 120, 180].map((minutes) => (
                <Pill
                  key={minutes}
                  label={minutes < 60 ? `${minutes} min` : `${minutes / 60} hr`}
                  tone={autoConfig.stayMinutes === minutes ? 'selected' : 'default'}
                  onPress={() => saveAutoPreferences({ stayMinutes: minutes }).catch((error) => setAutoError(String(error)))}
                />
              ))}
            </View>
          </View>

          <View style={styles.settingGroup}>
            <Text style={styles.settingTitle}>don’t create crumbs in these zones</Text>
            <Caption>Choose a place to keep private, such as home or work. The map preview shows the center of the zone.</Caption>
            <SearchField value={zoneQuery} onChangeText={setZoneQuery} placeholder="Search for a place" />
            {zoneQuery.trim().length > 1 && placeResults.slice(0, 4).map((place) => (
              <ListRow
                key={place.id}
                title={place.name}
                subtitle={place.address}
                actionLabel="Choose"
                onAction={() => {
                  setZoneLocation({ name: place.name, latitude: place.latitude, longitude: place.longitude });
                  setZoneQuery('');
                }}
              />
            ))}
            {searchingPlaces && <Caption>Searching places…</Caption>}
            <Button label="Use my current location" variant="secondary" onPress={useCurrentZoneLocation} />
            {zoneLocation && (
              <>
                <LocationMap latitude={zoneLocation.latitude} longitude={zoneLocation.longitude} name={zoneLocation.name} style={styles.zoneMap} />
                <Caption>{zoneLocation.name} · choose the radius to exclude</Caption>
                <View style={styles.optionRow}>
                  {[100, 250, 500].map((meters) => (
                    <Pill key={meters} label={`${meters} m`} tone={zoneRadius === meters ? 'selected' : 'default'} onPress={() => setZoneRadius(meters)} />
                  ))}
                </View>
                <Button label="Add no-crumb zone" onPress={addZone} />
              </>
            )}
            {autoConfig.zones.map((zone) => (
              <ListRow
                key={zone.id}
                title={zone.name}
                subtitle={`No crumbs within ${zone.radiusMeters} m`}
                actionLabel="Remove"
                onAction={() => removeZone(zone.id)}
              />
            ))}
            {autoConfig.zones.length === 0 && <Caption>No excluded zones yet.</Caption>}
          </View>

          {autoBusy && <Caption>Updating automatic crumbs…</Caption>}
          {autoConfig.enabled && photoPermission === false && <Caption>Location tracking is on. Photo access is off, so new crumbs won’t include photos.</Caption>}
          {!!autoError && <Caption>{autoError}</Caption>}
          <Caption>Your active stay and excluded zones stay on this device. When a stay qualifies, its private crumb and matching photos are saved to your account.</Caption>
        </View>
      )}
      <Modal
        visible={showSignOut}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSignOut(false)}
      >
        <View style={styles.signOutBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowSignOut(false)}
            accessibilityRole="button"
            accessibilityLabel="Close sign-out confirmation"
          />
          <View style={[styles.signOutSheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={styles.signOutHandle} />
            <Text style={styles.signOutTitle}>Sign out?</Text>
            <View style={styles.signOutIdentity}>
              <Avatar photo={currentUser?.avatar ?? emptyPhoto} size={52} />
              <View style={styles.signOutIdentityCopy}>
                <Text style={styles.signOutName}>{currentUser?.name ?? 'Your account'}</Text>
                <Caption>{currentUser?.handle ?? 'Your profile and crumbs stay saved.'}</Caption>
              </View>
            </View>
            <Text style={styles.signOutBody}>
              You’ll be signed out on this device. Your days and photos will be here when you return.
            </Text>
            {signOutError ? <Text style={styles.signOutError}>{signOutError}</Text> : null}
            <View style={styles.signOutActions}>
              <Button
                label="Cancel"
                variant="secondary"
                fill
                disabled={signOutBusy}
                onPress={() => setShowSignOut(false)}
              />
              <Button
                label={signOutBusy ? 'Signing out…' : 'Sign out'}
                fill
                disabled={signOutBusy}
                onPress={() => { void confirmSignOut(); }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: {
    marginLeft: 4,
    height: 29,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: colors.paper,
    boxShadow: shadows.lifted,
  },
  title: {
    marginTop: 15,
  },
  subtitle: {
    marginTop: -4,
    height: 32,
    fontFamily: fonts.body,
    fontSize: 22,
    color: colors.bark,
  },
  tabs: {
    marginTop: 8,
  },
  identity: {
    marginTop: 12,
    marginBottom: 15,
    alignItems: 'center',
  },
  editBadge: {
    position: 'absolute',
    left: 81,
    top: 82,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.crumb,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editIcon: {
    width: 14,
    height: 14,
  },
  name: {
    marginTop: 10,
    height: 30,
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.ink,
  },
  handle: {
    height: 20,
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.bark,
  },
  autoSettings: { gap: 18, paddingBottom: 30 },
  autoCard: { padding: 16 },
  autoRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  autoCopy: { flex: 1, gap: 8 },
  autoTitle: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  settingGroup: { gap: 12 },
  settingTitle: { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.ink },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  zoneMap: { height: 190, overflow: 'hidden', borderRadius: 12, backgroundColor: colors.paper },
  accountActions: {
    marginTop: 24,
    gap: 12,
  },
  accountBubble: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 23,
  },
  signOutBubble: {
    borderWidth: 1.5,
    borderColor: colors.bark,
    backgroundColor: colors.cream,
  },
  deleteBubble: {
    backgroundColor: colors.crumb,
  },
  bubblePressed: {
    opacity: 0.75,
  },
  signOut: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.bark,
  },
  deleteAccount: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.white,
  },
  signOutBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  signOutSheet: {
    gap: 16,
    paddingHorizontal: 24,
    paddingTop: 18,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.paper,
  },
  signOutHandle: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.sand,
  },
  signOutTitle: { color: colors.ink, fontFamily: fonts.display, fontSize: 28, lineHeight: 34 },
  signOutIdentity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  signOutIdentityCopy: { flex: 1, gap: 3 },
  signOutName: { color: colors.ink, fontFamily: fonts.bodySemiBold, fontSize: 16 },
  signOutBody: { color: colors.ink, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  signOutError: { color: colors.crumb, fontFamily: fonts.body, fontSize: 13 },
  signOutActions: { flexDirection: 'row', gap: 10 },
});
