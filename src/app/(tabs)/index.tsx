import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TourAnchor } from '@/components/TourOverlay';
import { HeroTitle, Photo, PhotoCard, Pill, Screen, SectionHeading } from '@/components/ui';
import { emptyPhoto, useFriends, useHighlights, useRecentPhotos } from '@/data';
import { colors, fonts, radii } from '@/theme';

const wrappedPositions = [
  { top: 0, left: 0, zIndex: 1 },
  { top: 0, left: 168, zIndex: 1 },
  { top: 150, left: 0 },
  { top: 150, left: 168 },
];

export default function Home() {
  const { data: recentPhotos = [] } = useRecentPhotos(wrappedPositions.length);
  const { data: friends = [] } = useFriends();
  const { data: highlights = [] } = useHighlights();
  const weeklyWrapped = wrappedPositions.map((_, index) => recentPhotos[index] ?? emptyPhoto);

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

      {recentPhotos.length === 0 ? (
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

      <SectionHeading label="friends" gap={9} labelInset={5} style={[styles.sectionRow, styles.friendsHeading]} />

      <View style={styles.friendsGrid}>
        {friends.map((friend) => (
          <PhotoCard
            key={friend.id}
            photo={friend.avatar}
            title={friend.name}
            subtitle={`${friend.places} places, ${friend.newPlaces} new`}
            onPress={() => router.push(`/friend/${friend.id}` as Href)}
          />
        ))}
      </View>

      <SectionHeading label="recent highlights" gap={9} labelInset={5} style={styles.highlightsHeading} />

      <View style={styles.highlights}>
        {highlights.map((highlight) => (
          <Pressable
            key={highlight.id}
            style={styles.highlight}
            onPress={() => router.push(`/crumb/${highlight.id}?friend=${highlight.friendId}` as Href)}
            accessibilityRole="button"
          >
            <Text style={styles.highlightTitle}>{highlight.friendName ?? 'A friend'}’s recent highlight</Text>
            <View style={styles.highlightDetails}>
              <View style={styles.tags}>
                <Pill label={highlight.tag} size="tag" tone="toast" />
                <Pill label={highlight.date} size="tag" tone="outline" />
              </View>
              <Pill label="crumbs" size="action" tone="plain" trailingIcon={require('@assets/icons/arrow-up-right.svg')} />
            </View>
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
  friendsHeading: {
    marginTop: 13,
  },
  friendsGrid: {
    marginTop: 4,
    marginHorizontal: -2,
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 8,
    rowGap: 14,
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
  highlightTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.ink,
  },
  highlightDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tags: {
    flexDirection: 'row',
    gap: 7,
  },
  highlightPhoto: {
    height: 228,
  },
});
