import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, fonts } from '@/views/theme';

import { BackButton } from './BackButton';
import { TitleRow } from './TitleRow';

type Props = {
  back: ComponentProps<typeof BackButton>;
  title: ComponentProps<typeof TitleRow>;
  subtitle?: string;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  titleAction?: ReactNode;
};

/** Back control, title with crumbs and a supporting line — the header used by every detail screen. */
export function PageHeader({ back, title, subtitle, gap = 20, style, children, titleAction }: Props) {
  return (
    <View style={[{ gap }, style]}>
      <BackButton {...back} />
      <TitleRow {...title} />
      {titleAction && <View style={styles.titleAction}>{titleAction}</View>}
      {subtitle !== undefined && <Text style={styles.subtitle}>{subtitle}</Text>}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  titleAction: {
    alignItems: 'flex-start',
    alignSelf: 'stretch',
    marginTop: -8,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18.85,
    color: colors.bark,
  },
});
