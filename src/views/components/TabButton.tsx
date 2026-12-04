import { Image, type ImageSource } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet } from 'react-native';

import { colors, fonts, layout } from '@/views/theme';

type Props = {
  icon: ImageSource;
  label: string;
  onPress: () => void;
  isFocused?: boolean;
};

export function TabButton({ icon, label, onPress, isFocused = false }: Props) {
  const focus = useState(() => new Animated.Value(isFocused ? 1 : 0))[0];

  useEffect(() => {
    Animated.timing(focus, {
      toValue: isFocused ? 1 : 0,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [focus, isFocused]);

  const scale = focus.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] });
  const labelOpacity = focus.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Image source={icon} style={[styles.icon, { tintColor: colors.bark }]} />
        <Animated.View style={[styles.activeIcon, { opacity: focus }]} pointerEvents="none">
          <Image source={icon} style={[styles.icon, { tintColor: colors.crumb }]} />
        </Animated.View>
      </Animated.View>
      <Animated.Text style={[styles.label, { opacity: labelOpacity }, isFocused && styles.labelActive]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

const iconSize = layout.tabBarIconSize - 7;

const styles = StyleSheet.create({
  button: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingTop: 6,
    paddingBottom: 4,
  },
  pressed: {
    transform: [{ scale: 0.94 }],
  },
  icon: {
    width: iconSize,
    height: iconSize,
  },
  activeIcon: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  label: {
    fontFamily: fonts.body,
    fontSize: 11,
    lineHeight: 14,
    color: colors.muted,
  },
  labelActive: {
    fontFamily: fonts.bodyMedium,
    color: colors.bark,
  },
});
