import { Image, type ImageSource } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { TourAnchor } from '@/views/components/TourOverlay';
import { WeeklyCollage, WEEKLY_COLLAGE_MAX_PHOTOS } from '@/views/components/WeeklyCollage';
import { Caption, HeroTitle, Photo, Screen, SectionHeading } from '@/views/components/ui';
import { useFriends, useHighlights } from '@/viewModels/friends';
import { useDayLog, useWeeklyCrumbs } from '@/viewModels/crumbs';
import type { Stop } from '@/models/types';
import { colors, fonts } from '@/views/theme';

function SpinningOrnament({
  source,
  width,
  height,
  durationMs,
  reverse = false,
}: {
  source: ImageSource;
  width: number;
  height: number;
  durationMs: number;
  reverse?: boolean;
}) {
  const [spin] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: durationMs,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [durationMs, spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: reverse ? ['0deg', '-360deg'] : ['0deg', '360deg'],
  });

  return (
    <Animated.View style={{ width, height, transform: [{ rotate }] }}>
      <Image source={source} style={{ width, height }} contentFit="contain" />
    </Animated.View>
  );
}

function TodayCrumbsSection({
  stops,
  loading,
  headingStyle,
}: {
  stops: Stop[];
  loading: boolean;
  headingStyle?: object;
}) {
  return (
    <>
      <SectionHeading label="today’s crumbs" gap={9} labelInset={5} style={headingStyle} />
      {loading ? (
        <Caption>Loading today’s crumbs…</Caption>
      ) : stops.length === 0 ? (
        <Caption>No crumbs yet today. Leave one to pin this day.</Caption>
      ) : (
        <View style={styles.highlights}>
          {stops.map((stop) => (
            <Pressable
              key={stop.id}
              style={styles.highlight}
              onPress={() => router.push(`/crumb/${stop.id}` as Href)}
              accessibilityRole="button"
            >
              <View style={styles.highlightHeading}>
                <Text numberOfLines={1} style={styles.highlightPlace}>{stop.name}</Text>
                <Text style={styles.highlightDate}>{stop.time}</Text>
              </View>
              <Text style={styles.highlightByline}>{stop.city}</Text>
              {stop.photo?.source ? <Photo photo={stop.photo} style={styles.highlightPhoto} /> : null}
            </Pressable>
          ))}
        </View>
      )}
    </>
  );
}

export default function HomeView() {
  const today = new Date();
  const { data: weeklyCrumbs, loading: weeklyLoading } = useWeeklyCrumbs();
  const { data: friends, loading: friendsLoading } = useFriends();
  const { data: highlights, loading: highlightsLoading } = useHighlights();
  const { data: dayLog, loading: dayLoading } = useDayLog(today);
  const weeklyPhotos = (weeklyCrumbs ?? [])
    .flatMap((crumb) => (crumb.photo?.source ? [crumb.photo] : []))
    .slice(0, WEEKLY_COLLAGE_MAX_PHOTOS);
  const todayStops = dayLog?.stops ?? [];
  const hasFriends = (friends ?? []).length > 0;

  return (
    <Screen contentWidth={336}>
      <HeroTitle title="Home" height={84} ornamentsLeft={247} />

      <SectionHeading label="yours" fontSize={20} gap={7} labelInset={5} style={styles.sectionRow} />

      <TourAnchor id="home-note">
        <Pressable
          style={styles.noteButton}
          onPress={() => router.push('/log-day')}
          accessibilityRole="button"
          accessibilityLabel="leave today's crumb"
        >
          <SpinningOrnament
            source={require('@assets/shapes/crumb-triangle.svg')}
            width={14}
            height={12}
            durationMs={14000}
          />
          <Text style={styles.noteText}>leave today’s crumb!</Text>
          <SpinningOrnament
            source={require('@assets/shapes/crumb-star.svg')}
            width={20}
            height={18}
            durationMs={16000}
            reverse
          />
        </Pressable>
      </TourAnchor>

      {weeklyLoading ? (
        <View style={styles.wrappedLoading}>
          <Caption>Loading your week…</Caption>
        </View>
      ) : weeklyPhotos.length === 0 ? (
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
          <WeeklyCollage photos={weeklyPhotos} />
          <View pointerEvents="none" style={styles.wrappedOverlay} />
          <Text style={styles.wrappedText}>your weekly wrapped.</Text>
        </Pressable>
      )}

      {friendsLoading ? (
        <Caption style={styles.sectionLoading}>Loading…</Caption>
      ) : hasFriends ? (
        <>
          <SectionHeading label="recent shared crumbs" gap={9} labelInset={5} style={styles.highlightsHeading} />
          <View style={styles.highlights}>
            {highlightsLoading ? (
              <Caption>Loading shared crumbs…</Caption>
            ) : (highlights ?? []).length === 0 ? (
              <Caption>No shared crumbs from friends yet.</Caption>
            ) : (
              (highlights ?? []).map((highlight) => (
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
              ))
            )}
          </View>
          <TodayCrumbsSection stops={todayStops} loading={dayLoading} headingStyle={styles.highlightsHeading} />
        </>
      ) : (
        <TodayCrumbsSection stops={todayStops} loading={dayLoading} headingStyle={styles.highlightsHeading} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionRow: {
    height: 37,
  },
  noteButton: {
    marginTop: 4,
    minHeight: 56,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: colors.crumb,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 14,
    gap: 14,
  },
  noteText: {
    fontFamily: fonts.body,
    fontSize: 22,
    color: colors.crumb,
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
  wrappedLoading: {
    marginTop: 19,
    height: 304,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
  },
  sectionLoading: {
    marginTop: 27,
  },
  wrapped: {
    marginTop: 19,
    height: 304,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: colors.paper,
  },
  wrappedOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '50%',
    backgroundColor: 'rgba(0, 0, 0, 0.47)',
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
