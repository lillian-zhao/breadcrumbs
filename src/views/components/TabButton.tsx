import { Image, type ImageSource } from 'expo-image';
import { Pressable, StyleSheet } from 'react-native';

import { colors, layout } from '@/views/theme';

type Props = {
  icon: ImageSource;
  label: string;
  onPress: () => void;
  isFocused?: boolean;
};

export function TabButton({ icon, label, onPress, isFocused = false }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
      hitSlop={10}
      style={styles.button}
    >
      <Image source={icon} style={styles.icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: layout.tabBarIconSize - 5,
    height: layout.tabBarIconSize - 5,
    tintColor: colors.bark,
  },
});
