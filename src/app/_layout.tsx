import { Geom_400Regular, Geom_500Medium, Geom_600SemiBold, Geom_700Bold } from '@expo-google-fonts/geom';
import { Gloock_400Regular } from '@expo-google-fonts/gloock';
import { useFonts } from 'expo-font';
import { router, Stack, type Href, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConnectionsProvider } from '@/connections';
import { TabButton } from '@/components/TabButton';
import { TourOverlay, TourProvider } from '@/components/TourOverlay';
import { SessionProvider, useSession } from '@/session';
import { colors } from '@/theme';
import '@/lib/auto-crumb-task';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Gloock_400Regular,
    Geom_400Regular,
    Geom_500Medium,
    Geom_600SemiBold,
    Geom_700Bold,
  });

  if (!fontsLoaded) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SessionProvider>
        <ConnectionsProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </ConnectionsProvider>
      </SessionProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { session, onboarding } = useSession();
  const pathname = usePathname();
  // Tab the bottom nav is jumping to from a screen pushed over the tabs. While set, stack
  // animations are off so the pushed screens disappear instantly instead of sliding away.
  const [jumpTarget, setJumpTarget] = useState<string | null>(null);

  const goToTab = (href: string) => {
    if (router.canDismiss()) setJumpTarget(href);
    else router.replace(href as Href);
  };

  // Runs after the render that turned animations off has been committed, so the pop is instant.
  useEffect(() => {
    if (!jumpTarget) return;
    router.dismissAll();
    router.replace(jumpTarget as Href);
    // Safety net so animations can't stay disabled if the navigation never lands.
    const timeout = setTimeout(() => setJumpTarget(null), 1000);
    return () => clearTimeout(timeout);
  }, [jumpTarget]);

  // Once the tab is showing, turn animations back on (next frame, after the pop is committed).
  useEffect(() => {
    if (!jumpTarget || pathname !== jumpTarget) return;
    const frame = requestAnimationFrame(() => setJumpTarget(null));
    return () => cancelAnimationFrame(frame);
  }, [pathname, jumpTarget]);

  return (
    <TourProvider>
    <View style={styles.root}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.paper },
          ...(jumpTarget ? { animation: 'none' as const } : null),
        }}>
        <Stack.Protected guard={!!session} redirectTo={'/sign-in' as Href}>
          <Stack.Screen name="add-crumb" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="blocked" />
          <Stack.Screen name="calendar" />
          <Stack.Screen name="choose-location" />
          <Stack.Screen name="crumb/[id]" />
          <Stack.Screen name="delete-account" />
          <Stack.Screen name="edit-location" />
          <Stack.Screen name="edit-photo" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="friend-places/[id]" />
          <Stack.Screen name="friend/[id]" />
          <Stack.Screen name="journal/[id]" />
          <Stack.Screen name="linked-accounts" />
          <Stack.Screen name="log-day" />
          <Stack.Screen name="map-day/[id]" />
          <Stack.Screen name="people" />
          <Stack.Screen name="pin/[id]" />
          <Stack.Screen name="place/[id]" />
          <Stack.Screen name="recommend" />
          <Stack.Screen name="saved-spots" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="tour-crumb" />
          <Stack.Screen name="share" />
          <Stack.Screen name="visibility" />
          <Stack.Screen name="wrapped" />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Screen name="account-deleted" />
      </Stack>
      {session ? <BottomNavigation onSelectTab={goToTab} /> : null}
      {session && onboarding === 'unknown' ? <View style={styles.gate} /> : null}
      {session && onboarding === 'needed' ? <TourOverlay goToTab={goToTab} /> : null}
    </View>
    </TourProvider>
  );
}

function BottomNavigation({ onSelectTab }: { onSelectTab: (href: string) => void }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const isAccountDeleted = pathname === '/account-deleted';
  if (isAccountDeleted) return null;

  const tabs = [
    { label: 'Home', href: '/', icon: require('@assets/icons/tab-home.png'), active: pathname === '/' },
    { label: 'Map', href: '/map', icon: require('@assets/icons/tab-map.png'), active: pathname === '/map' },
    { label: 'Friends', href: '/friends', icon: require('@assets/icons/tab-friends.png'), active: pathname === '/friends' },
    { label: 'Profile', href: '/profile', icon: require('@assets/icons/tab-profile.png'), active: pathname === '/profile' },
  ] as const;

  return (
    <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 4) }]}>
      {tabs.map((tab) => (
        <TabButton
          key={tab.label}
          label={tab.label}
          icon={tab.icon}
          isFocused={tab.active}
          onPress={() => onSelectTab(tab.href)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  gate: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
  },
  bottomNav: {
    position: 'absolute',
    zIndex: 10,
    elevation: 10,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 2,
    backgroundColor: colors.cream,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.sand,
  },
});
