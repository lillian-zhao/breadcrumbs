import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Audience } from '@/models/api';
import { setCrumbAudience } from '@/viewModels/crumbs';
import { Button, Caption, ListRow, Pill, Toggle } from '@/views/components/ui';
import { colors, fonts } from '@/views/theme';

type Props = {
  crumbId: string;
  audience: Audience;
  onUpdated: () => Promise<void> | void;
  compact?: boolean;
};

export function CrumbVisibilityControl({ crumbId, audience, onUpdated, compact = false }: Props) {
  const insets = useSafeAreaInsets();
  const [confirmShare, setConfirmShare] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  const update = async (nextAudience: Audience) => {
    if (saving) return;
    setSaving(true);
    setError(undefined);
    try {
      await setCrumbAudience(crumbId, nextAudience);
      await onUpdated();
      setConfirmShare(false);
    } catch (reason) {
      console.warn(reason);
      setError('Could not update this crumb’s visibility. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const toggleAudience = (value: boolean) => {
    setError(undefined);
    if (value) setConfirmShare(true);
    else void update('private');
  };

  return (
    <>
      {compact ? (
        <View style={styles.compactControl}>
          <Pill
            size="chip"
            label={audience === 'friends' ? 'Shared' : 'Private'}
            icon={audience === 'friends' ? require('@assets/icons/users.svg') : require('@assets/icons/lock.svg')}
            tintIcons
            tone={audience === 'friends' ? 'selected' : 'outline'}
            accessibilityLabel={audience === 'friends' ? 'Make this crumb private' : 'Share this crumb with friends'}
            onPress={() => toggleAudience(audience !== 'friends')}
          />
          {error && !confirmShare ? <Caption>{error}</Caption> : null}
        </View>
      ) : (
        <ListRow
          title="Share with friends"
          subtitle={audience === 'friends' ? 'Friends can see this crumb' : 'Only you can see this crumb'}
          trailing={(
            <Toggle
              value={audience === 'friends'}
              accessibilityLabel={audience === 'friends' ? 'Make this crumb private' : 'Share this crumb with friends'}
              onValueChange={toggleAudience}
            />
          )}
        />
      )}
      {!compact && error && !confirmShare ? <Caption>{error}</Caption> : null}
      <Modal visible={confirmShare} transparent animationType="slide" onRequestClose={() => setConfirmShare(false)}>
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => { if (!saving) setConfirmShare(false); }}
            accessibilityRole="button"
            accessibilityLabel="Close sharing confirmation"
          />
          <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
            <View style={styles.handle} />
            <Text style={styles.title}>Share this crumb?</Text>
            <Text style={styles.body}>Your friends will be able to see this place, its photos, and your note.</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.actions}>
              <Button label="Cancel" variant="secondary" fill disabled={saving} onPress={() => setConfirmShare(false)} />
              <Button label={saving ? 'Sharing…' : 'Share with friends'} fill disabled={saving} onPress={() => void update('friends')} />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  compactControl: { alignItems: 'flex-start' },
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
