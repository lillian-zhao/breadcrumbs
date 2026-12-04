import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/views/components/ui';
import { colors, fonts } from '@/views/theme';

type Props = {
  visible: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  busyLabel?: string;
  busy?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmationSheet({
  visible,
  title,
  body,
  confirmLabel,
  busyLabel,
  busy = false,
  error,
  onCancel,
  onConfirm,
}: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => { if (!busy) onCancel(); }}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => { if (!busy) onCancel(); }}
          accessibilityRole="button"
          accessibilityLabel="Close confirmation"
        />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <View style={styles.actions}>
            <Button label="Cancel" variant="secondary" fill disabled={busy} onPress={onCancel} />
            <Button
              label={busy ? busyLabel ?? 'Working…' : confirmLabel}
              fill
              disabled={busy}
              onPress={onConfirm}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.4)' },
  sheet: {
    gap: 16,
    paddingHorizontal: 24,
    paddingTop: 18,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: colors.paper,
  },
  handle: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: colors.sand },
  title: { color: colors.ink, fontFamily: fonts.display, fontSize: 28, lineHeight: 34 },
  body: { color: colors.ink, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  error: { color: colors.crumb, fontFamily: fonts.body, fontSize: 13 },
  actions: { flexDirection: 'row', gap: 10 },
});
