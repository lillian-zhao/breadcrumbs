import { Geom_400Regular, Geom_500Medium, Geom_600SemiBold, Geom_700Bold } from '@expo-google-fonts/geom';
import { Gloock_400Regular } from '@expo-google-fonts/gloock';
import { useFonts } from 'expo-font';
import { router, Stack, type Href, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConnectionsProvider } from '@/connections';
import { TabButton } from '@/components/TabButton';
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
    <SessionProvider>
      <ConnectionsProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </ConnectionsProvider>
    </SessionProvider>
  );
}

function RootNavigator() {
  const { session } = useSession();

  return (
    <View style={styles.root}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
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
          <Stack.Screen name="share" />
          <Stack.Screen name="visibility" />
          <Stack.Screen name="wrapped" />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Screen name="account-deleted" />
      </Stack>
      {session ? <BottomNavigation /> : null}
    </View>
  );
}

function BottomNavigation() {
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
          onPress={() => router.replace(tab.href as Href)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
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
