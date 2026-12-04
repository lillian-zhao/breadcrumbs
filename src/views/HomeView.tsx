import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TourAnchor } from '@/views/components/TourOverlay';
import { HeroTitle, Photo, Screen, SectionHeading } from '@/views/components/ui';
import { emptyPhoto } from '@/models/photos';
import { useHighlights } from '@/viewModels/friends';
import { useWeeklyCrumbs } from '@/viewModels/crumbs';
import { colors, fonts, radii } from '@/views/theme';

const wrappedPositions = [
  { top: 0, left: 0, zIndex: 1 },
  { top: 0, left: 168, zIndex: 1 },
  { top: 150, left: 0 },
  { top: 150, left: 168 },
];

export default function HomeView() {
  const { data: weeklyCrumbs = [] } = useWeeklyCrumbs();
  const { data: highlights = [] } = useHighlights();
  const weeklyPhotos = weeklyCrumbs.flatMap((crumb) => crumb.photo ? [crumb.photo] : []);
  const weeklyWrapped = wrappedPositions.map((_, index) => weeklyPhotos[index] ?? emptyPhoto);

  return (
    <Screen contentWidth={336}>
      <HeroTitle title="Home" height={84} ornamentsLeft={247} />

      <SectionHeading label="yours" fontSize={20} gap={7} labelInset={5} style={styles.sectionRow} />

      <TourAnchor id="home-note">
        <Pressable style={styles.noteButton} onPress={() => router.push('/log-day')} accessibilityRole="button">
          <Image source={require('@assets/icons/bread.png')} style={styles.noteIcon} />
          <Text style={styles.noteText}>note today’s crumb!</Text>
        </Pressable>
      </TourAnchor>

      {weeklyPhotos.length === 0 ? (
        <View style={styles.emptyTrail}>
          <Image source={require('@assets/shapes/crumb-ornaments-page.svg')} style={styles.emptyOrnaments} />
          <Text style={styles.emptyTitle}>No crumbs yet</Text>
          <Text style={styles.emptyBody}>Your stops will show up here after you save your first crumb.</Text>
        </View>
      ) : (
        <Pressable
          style={styles.wrapped}
          onPress={() => router.push('/wrapped' as Href)}
          accessibilityRole="button"
          accessibilityLabel="your weekly wrapped"
        >
          {weeklyWrapped.map((photo, index) => (
            <Photo key={index} photo={photo} style={[styles.wrappedTile, wrappedPositions[index]]} />
          ))}
          <Image source={require('@assets/shapes/wrapped-overlay.svg')} style={styles.wrappedOverlay} />
          <Text style={styles.wrappedText}>your weekly wrapped.</Text>
        </Pressable>
      )}

      <SectionHeading label="recent shared crumbs" gap={9} labelInset={5} style={styles.highlightsHeading} />

      <View style={styles.highlights}>
        {highlights.map((highlight) => (
          <Pressable
            key={highlight.id}
            style={styles.highlight}
            onPress={() => router.push(`/crumb/${highlight.id}?friend=${highlight.friendId}` as Href)}
            accessibilityRole="button"
          >
            <View style={styles.highlightHeading}>
              <Text numberOfLines={1} style={styles.highlightPlace}>{highlight.tag}</Text>
              <Text style={styles.highlightDate}>{highlight.date}</Text>
            </View>
            <Text style={styles.highlightByline}>{highlight.friendName ?? 'A friend'}</Text>
            <Photo photo={highlight.photo} style={styles.highlightPhoto} />
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionRow: {
    height: 37,
  },
  noteButton: {
    marginTop: 4,
    height: 81,
    borderRadius: radii.button,
    backgroundColor: colors.toast,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 21,
    gap: 16,
  },
  noteIcon: {
    width: 32,
    height: 32,
  },
  noteText: {
    fontFamily: fonts.body,
    fontSize: 24,
    color: colors.white,
  },
  emptyTrail: {
    marginTop: 19,
    gap: 8,
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.cream,
  },
  emptyOrnaments: { width: 57, height: 17 },
  emptyTitle: { fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.ink },
  emptyBody: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.ink },
  wrapped: {
    marginTop: 19,
    height: 304,
  },
  wrappedTile: {
    position: 'absolute',
    width: 168,
    height: 154,
  },
  wrappedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 336,
    height: 304,
  },
  wrappedText: {
    position: 'absolute',
    left: 21,
    top: 188,
    width: 311,
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 46,
    color: colors.white,
  },
  highlightsHeading: {
    marginTop: 27,
    height: 37,
  },
  highlights: {
    marginTop: 4,
    gap: 28,
  },
  highlight: {
    gap: 12,
  },
  highlightHeading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  highlightPlace: {
    flex: 1,
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.ink,
  },
  highlightDate: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.bark,
  },
  highlightByline: {
    marginTop: -8,
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.caption,
  },
  highlightPhoto: {
    height: 228,
  },
});
