import { useState, type ReactNode } from 'react';
import {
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
import { useKeyboardVisible } from '@/viewModels/useKeyboardVisible';
import { useScreenTop } from '@/views/components/ui/useScreenTop';
import { colors, layout } from '@/views/theme';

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
  const keyboardVisible = useKeyboardVisible();
  // The keyboard covers the tab bar, so the footer only needs a small gap above the keyboard.
  const footerPaddingBottom = keyboardVisible ? 12 : paddingBottom;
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
        {children}
      </ScrollView>
      {footer ? (
        <FooterContainer
          style={[
            styles.footer,
            { paddingHorizontal, paddingBottom: footerPaddingBottom },
            contentWidth !== undefined && { width: '100%', maxWidth: contentWidth, alignSelf: 'center' },
          ]}
        >
          {footer}
        </FooterContainer>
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
