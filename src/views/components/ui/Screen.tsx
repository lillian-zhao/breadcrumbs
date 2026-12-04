import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View as FooterContainer,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { refreshAll } from '@/viewModels/refresh';
import { useSession } from '@/viewModels/SessionContext';
import { colors, layout } from '@/views/theme';

import { useScreenTop } from './useScreenTop';

type Props = {
  children: ReactNode;
  /** Distance below the status bar where the Figma frame starts its content. */
  topOffset?: number;
  /** `statusBar` frames reserve the 62px iPhone status bar; `safeArea` frames start right at the inset. */
  edge?: 'statusBar' | 'safeArea';
  /** Leave room for the floating tab bar. */
  withTabBar?: boolean;
  paddingHorizontal?: number;
  contentWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
  /** Actions that stay above the tab bar while the screen content scrolls. */
  footer?: ReactNode;
  scrollEnabled?: boolean;
  /** Pull down to reload this screen's data. On by default whenever the screen scrolls. */
  refreshable?: boolean;
};

export function Screen({
  children,
  topOffset = 0,
  edge = 'statusBar',
  withTabBar = true,
  paddingHorizontal = 0,
  contentWidth,
  contentStyle,
  footer,
  scrollEnabled = true,
  refreshable = true,
}: Props) {
  const statusBarTop = useScreenTop(topOffset);
  const insets = useSafeAreaInsets();
  const paddingTop = edge === 'statusBar' ? statusBarTop : insets.top + topOffset;
  const paddingBottom = withTabBar ? layout.tabBarClearance : Math.max(insets.bottom, 28);
  const [refreshing, setRefreshing] = useState(false);
  const { onboarding } = useSession();
  const enter = useState(() => new Animated.Value(onboarding === 'needed' ? 1 : 0))[0];

  useFocusEffect(
    useCallback(() => {
      if (onboarding === 'needed') {
        enter.setValue(1);
        return;
      }
      enter.setValue(0);
      Animated.timing(enter, {
        toValue: 1,
        duration: 340,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }, [enter, onboarding]),
  );

  const arrive = {
    opacity: enter,
    transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={footer ? 'padding' : Platform.OS === 'ios' ? undefined : 'padding'}
    >
      <ScrollView
        style={styles.screen}
        scrollEnabled={scrollEnabled}
        contentContainerStyle={[
          { paddingTop, paddingBottom: footer ? 20 : paddingBottom, paddingHorizontal },
          contentWidth !== undefined && { width: '100%', maxWidth: contentWidth, alignSelf: 'center' },
          contentStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={!footer}
        refreshControl={
          refreshable ? (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              enabled={scrollEnabled}
              tintColor={colors.bark}
              colors={[colors.crumb]}
              // Android draws the spinner at the very top; keep it below the status bar.
              progressViewOffset={insets.top}
            />
          ) : undefined
        }
      >
        <Animated.View style={arrive}>{children}</Animated.View>
      </ScrollView>
      {footer ? (
        <Animated.View style={arrive}>
          <FooterContainer
            style={[
              styles.footer,
              { paddingHorizontal, paddingBottom },
              contentWidth !== undefined && { width: '100%', maxWidth: contentWidth, alignSelf: 'center' },
            ]}
          >
            {footer}
          </FooterContainer>
        </Animated.View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  footer: {
    paddingTop: 12,
    backgroundColor: colors.paper,
  },
});
