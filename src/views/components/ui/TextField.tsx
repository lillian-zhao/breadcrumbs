import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { colors, fonts, radii } from '@/views/theme';

type Props = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  helper?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  autoComplete?: TextInputProps['autoComplete'];
  autoCorrect?: boolean;
  textContentType?: TextInputProps['textContentType'];
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Labeled "Form field" with an optional helper line. */
export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  helper,
  multiline = false,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  autoComplete,
  autoCorrect,
  textContentType,
  compact = false,
  style,
}: Props) {
  return (
    <View style={[styles.field, compact && styles.compactField, style]}>
      <Text style={[styles.label, compact && styles.compactLabel]}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          multiline ? styles.multiline : styles.singleLine,
          compact && (multiline ? styles.compactMultiline : styles.compactSingleLine),
        ]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        autoCorrect={autoCorrect}
        textContentType={textContentType}
        textAlignVertical={multiline ? 'top' : 'center'}
        accessibilityLabel={label}
      />
      {helper !== undefined && <Text style={styles.helper}>{helper}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 7,
  },
  label: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.bark,
  },
  input: {
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.sand,
    borderRadius: radii.card,
    backgroundColor: colors.cream,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink,
    // Android adds extra space above custom fonts, which also pushes the text off-center.
    includeFontPadding: false,
  },
  // A fixed height with no vertical padding or lineHeight lets iOS and Android center the
  // typed text themselves; lineHeight on a one-line input draws the text off-center on iOS.
  singleLine: {
    height: 46,
    paddingVertical: 0,
  },
  multiline: {
    minHeight: 96,
    paddingVertical: 12,
    lineHeight: 21.7,
  },
  compactField: { gap: 4 },
  compactLabel: { fontSize: 11 },
  compactSingleLine: { height: 32, paddingHorizontal: 10, fontSize: 13 },
  compactMultiline: { paddingVertical: 7, paddingHorizontal: 10, fontSize: 13, lineHeight: 18.2 },
  helper: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 18.6,
    color: colors.caption,
  },
});
