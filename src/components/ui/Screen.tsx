import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { refreshAll } from '@/hooks/refresh';
import { useScreenTop } from '@/hooks/useScreenTop';
import { colors, layout } from '@/theme';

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
  scrollEnabled = true,
  refreshable = true,
}: Props) {
  const statusBarTop = useScreenTop(topOffset);
  const insets = useSafeAreaInsets();
  const paddingTop = edge === 'statusBar' ? statusBarTop : insets.top + topOffset;
  const paddingBottom = withTabBar ? layout.tabBarClearance : Math.max(insets.bottom, 28);
  const [refreshing, setRefreshing] = useState(false);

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
      behavior={Platform.OS === 'ios' ? undefined : 'padding'}
    >
      <ScrollView
        style={styles.screen}
        scrollEnabled={scrollEnabled}
        contentContainerStyle={[
          { paddingTop, paddingBottom, paddingHorizontal },
          contentWidth !== undefined && { width: '100%', maxWidth: contentWidth, alignSelf: 'center' },
          contentStyle,
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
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
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
});
