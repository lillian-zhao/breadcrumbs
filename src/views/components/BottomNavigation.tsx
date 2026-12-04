import { usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardVisible } from '@/viewModels/useKeyboardVisible';
import { TabButton } from '@/views/components/TabButton';
import { colors } from '@/views/theme';

import { TourAnchor } from './TourOverlay';

const tabs = [
  { label: 'Home', href: '/', tourId: 'tab-home', icon: require('@assets/icons/tab-home.png') },
  { label: 'Map', href: '/map', tourId: 'tab-map', icon: require('@assets/icons/tab-map.png') },
  { label: 'People', href: '/friends', tourId: 'tab-friends', icon: require('@assets/icons/tab-friends.png') },
  { label: 'Profile', href: '/profile', tourId: 'tab-profile', icon: require('@assets/icons/tab-profile.png') },
] as const;

/** The app-wide tab bar. It sits over every signed-in screen, not just the tabs. */
export function BottomNavigation({ onSelectTab }: { onSelectTab: (href: string) => void }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  // Hidden while typing so it doesn't ride up on top of the keyboard (Android) or a screen's footer.
  const keyboardVisible = useKeyboardVisible();
  if (pathname === '/account-deleted' || keyboardVisible) return null;

  return (
    <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 4) }]}>
      {tabs.map((tab) => (
        <TourAnchor key={tab.tourId} id={tab.tourId} persistent style={styles.tabSlot}>
          <TabButton
            label={tab.label}
            icon={tab.icon}
            isFocused={pathname === tab.href}
            onPress={() => onSelectTab(tab.href)}
          />
        </TourAnchor>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabSlot: {
    flex: 1,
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
