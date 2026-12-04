import { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { TourAnchor } from '@/views/components/TourOverlay';
import { BackButton, Pill, Screen } from '@/views/components/ui';
import { colors, fonts } from '@/views/theme';

const rust = '#a23c23';

export default function TourCrumbView() {
  const [audience, setAudience] = useState<'private' | 'friends'>('private');

  return (
    <Screen edge="safeArea" topOffset={16} paddingHorizontal={24} refreshable={false}>
      <BackButton label="Home" />
      <Text style={styles.title}>Leave a crumb</Text>
      <Text style={styles.kicker}>PRACTICE CRUMB  /  NOTHING IS SAVED</Text>

      <View style={styles.form}>
        <View style={styles.fields}>
          <TourAnchor id="tour-crumb-place">
            <View style={styles.row}>
            <Image source={require('@assets/icons/map-pin-row.svg')} style={styles.rowIcon} />
            <View style={styles.rowCopy}>
              <Text style={styles.fieldLabel}>Place</Text>
              <Text style={styles.fieldValue}>Neighborhood café</Text>
            </View>
            </View>
          </TourAnchor>
          <View style={styles.divider} />
          <TourAnchor id="tour-crumb-photo">
            <View style={styles.row}>
            <Image source={require('@assets/icons/camera.svg')} style={styles.rowIcon} />
            <View style={styles.rowCopy}>
              <Text style={styles.fieldLabel}>Photo</Text>
              <Text style={styles.fieldValue}>One little moment</Text>
            </View>
            <Image source={require('@assets/photos/dessert-cups.png')} style={styles.thumb} contentFit="cover" />
            </View>
          </TourAnchor>
          <View style={styles.divider} />
          <TourAnchor id="tour-crumb-note">
            <View style={styles.row}>
            <Image source={require('@assets/icons/calendar-row.svg')} style={styles.rowIcon} />
            <View style={styles.rowCopy}>
              <Text style={styles.fieldLabel}>Note</Text>
              <Text style={styles.fieldValue}>Coffee after a long walk.</Text>
            </View>
            </View>
          </TourAnchor>
        </View>

        <TourAnchor id="tour-crumb-audience" style={styles.audience}>
          <Text style={styles.audienceTitle}>Who can see this?</Text>
          <View style={styles.pills}>
            <Pill
              label="Only me"
              icon={require('@assets/icons/lock.svg')}
              tintIcons
              tone={audience === 'private' ? 'selected' : 'default'}
              onPress={() => setAudience('private')}
            />
            <Pill
              label="Friends"
              icon={require('@assets/icons/users.svg')}
              tintIcons
              tone={audience === 'friends' ? 'selected' : 'default'}
              onPress={() => setAudience('friends')}
            />
          </View>
          <Text style={styles.audienceHelp}>Only me is the default. Friends shares only this stop.</Text>
        </TourAnchor>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: 18,
    fontFamily: fonts.display,
    fontSize: 44,
    lineHeight: 50,
    color: rust,
  },
  kicker: {
    marginTop: 6,
    marginBottom: 22,
    fontFamily: fonts.body,
    fontSize: 11,
    letterSpacing: 1,
    color: colors.bark,
  },
  form: { gap: 16 },
  fields: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#d6c6a8',
    backgroundColor: colors.cream,
    overflow: 'hidden',
  },
  row: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
  },
  rowIcon: { width: 21, height: 21 },
  rowCopy: { flex: 1, gap: 3 },
  fieldLabel: { fontFamily: fonts.body, fontSize: 12, color: colors.caption },
  fieldValue: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.ink },
  thumb: { width: 42, height: 42, borderRadius: 6 },
  divider: { height: 1, backgroundColor: '#d6c6a8' },
  audience: {
    gap: 12,
    padding: 15,
    borderRadius: 16,
    backgroundColor: colors.cream,
  },
  audienceTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.ink },
  pills: { flexDirection: 'row', gap: 8 },
  audienceHelp: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.caption },
});
