import { Geom_400Regular, Geom_500Medium, Geom_600SemiBold, Geom_700Bold } from '@expo-google-fonts/geom';
import { Gloock_400Regular } from '@expo-google-fonts/gloock';
import { useFonts } from 'expo-font';
import { Stack, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import '@/models/auto-crumb-notifications';
import '@/models/auto-crumb-task';
import { ConnectionsProvider } from '@/viewModels/ConnectionsContext';
import { SessionProvider, useSession } from '@/viewModels/SessionContext';
import { useInstantTabSwitch } from '@/viewModels/useInstantTabSwitch';
import { BottomNavigation } from '@/views/components/BottomNavigation';
import { TourOverlay, TourProvider } from '@/views/components/TourOverlay';
import { colors } from '@/views/theme';

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Gloock_400Regular,
    Geom_400Regular,
    Geom_500Medium,
    Geom_600SemiBold,
    Geom_700Bold,
  });

  if (!fontsLoaded) {
    return <View style={[styles.root, styles.boot]} />;
  }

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
  const { animationsOff, goToTab } = useInstantTabSwitch();

  return (
    <TourProvider>
      <View style={styles.root}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.paper },
            ...(animationsOff ? { animation: 'none' as const } : null),
          }}>
          <Stack.Protected guard={!!session} redirectTo={'/sign-in' as Href}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="add-crumb" />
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
            <Stack.Screen name="saved-location/[id]" />
            <Stack.Screen name="saved-spots" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="tour-crumb" />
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  boot: { backgroundColor: colors.paper },
  // Blocks taps while we check whether this account still needs the first-run tour.
  gate: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
  },
});
