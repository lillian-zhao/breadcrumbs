import { Image, type ImageSource } from 'expo-image';
import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { emptyPhoto } from '@/models/photos';
import { useFriends, useHighlights } from '@/viewModels/friends';
import { Avatar, Caption, Photo, Screen, TitleRow } from '@/views/components/ui';
import { colors, fonts } from '@/views/theme';

function SpinningOrnament({
  source,
  width,
  height,
  durationMs,
  reverse = false,
  tintColor,
}: {
  source: ImageSource;
  width: number;
  height: number;
  durationMs: number;
  reverse?: boolean;
  tintColor?: string;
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
      <Image source={source} style={{ width, height, tintColor }} contentFit="contain" />
    </Animated.View>
  );
}

/** People-tab friends feed: avatar strip, recommend CTA, and recent shared highlights. */
export default function FriendsFeedView() {
  const { data: friends = [], loading: friendsLoading } = useFriends();
  const { data: highlights = [], loading: highlightsLoading } = useHighlights();
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);

  const visibleHighlights = useMemo(() => {
    if (!selectedFriendId) return highlights;
    return highlights.filter((highlight) => highlight.friendId === selectedFriendId);
  }, [highlights, selectedFriendId]);

  const loading = friendsLoading || highlightsLoading;

  return (
    <Screen topOffset={22} paddingHorizontal={24}>
      <TitleRow title="Friends" fontSize={60} lineHeight={69} ornaments="friends" />

      <View style={styles.body}>
        <Pressable
          style={styles.recommendButton}
          onPress={() => router.push('/recommend' as Href)}
          accessibilityRole="button"
          accessibilityLabel="Check out where your friends recommend"
        >
          <SpinningOrnament
            source={require('@assets/shapes/crumb-small-star.svg')}
            width={16}
            height={14}
            durationMs={15000}
          />
          <Text style={styles.recommendText}>where friends recommend</Text>
          <SpinningOrnament
            source={require('@assets/shapes/pin-tail.svg')}
            width={14}
            height={16}
            durationMs={17000}
            reverse
            tintColor={colors.crumb}
          />
        </Pressable>

        {friends.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.friendStrip}
          >
            {friends.map((friend) => {
              const selected = selectedFriendId === friend.id;
              return (
                <Pressable
                  key={friend.id}
                  style={styles.friendChip}
                  onPress={() => setSelectedFriendId((current) => (current === friend.id ? null : friend.id))}
                  onLongPress={() => router.push(`/friend/${friend.id}` as Href)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${friend.name}${selected ? ', selected' : ''}. Double tap to filter, long press for profile`}
                >
                  <Avatar
                    photo={friend.avatar ?? emptyPhoto}
                    size={84}
                    ringColor={selected ? colors.crumb : colors.sand}
                    ringWidth={3}
                  />
                  <Text numberOfLines={1} style={[styles.friendName, selected && styles.friendNameSelected]}>
                    {friend.name.split(' ')[0]}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : !friendsLoading ? (
          <Caption>Add friends from your profile to see their crumbs here.</Caption>
        ) : null}

        <View style={styles.rule} />

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.crumb} />
            <Caption>Loading friends…</Caption>
          </View>
        ) : visibleHighlights.length === 0 ? (
          <Caption>
            {selectedFriendId
              ? 'No recent shared crumbs from this friend.'
              : 'No shared crumbs from friends yet.'}
          </Caption>
        ) : (
          <View style={styles.highlights}>
            {visibleHighlights.map((highlight) => {
              const firstName = (highlight.friendName ?? 'Friend').split(' ')[0];
              return (
                <View key={highlight.id} style={styles.highlight}>
                  <Text style={styles.highlightHeading}>{firstName}’s recent highlights</Text>
                  <View style={styles.highlightMeta}>
                    <View style={styles.dateChip}>
                      <Text style={styles.dateText}>{highlight.date}</Text>
                    </View>
                    <Pressable
                      style={styles.crumbsAction}
                      onPress={() => {
                        if (highlight.day) {
                          router.push(`/journal/${highlight.friendId}?date=${highlight.day}` as Href);
                          return;
                        }
                        router.push(`/friend/${highlight.friendId}` as Href);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${firstName}’s crumbs`}
                    >
                      <Text style={styles.crumbsLabel}>crumbs</Text>
                      <Image
                        source={require('@assets/icons/arrow-up-right.svg')}
                        style={styles.crumbsArrow}
                      />
                    </Pressable>
                  </View>
                  <Pressable
                    onPress={() => router.push(`/crumb/${highlight.id}?friend=${highlight.friendId}` as Href)}
                    accessibilityRole="button"
                    accessibilityLabel={`${highlight.tag} by ${highlight.friendName ?? 'a friend'}`}
                  >
                    <Photo photo={highlight.photo} radius={12} style={styles.highlightPhoto} />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingTop: 24,
    gap: 20,
  },
  friendStrip: {
    gap: 8,
    paddingRight: 8,
  },
  friendChip: {
    width: 84,
    alignItems: 'center',
    gap: 6,
  },
  friendName: {
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 15,
    color: colors.bark,
    textAlign: 'center',
    width: 84,
  },
  friendNameSelected: {
    color: colors.crumb,
    fontFamily: fonts.bodySemiBold,
  },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.sand,
  },
  recommendButton: {
    minHeight: 56,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: colors.crumb,
    backgroundColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
  },
  recommendText: {
    fontFamily: fonts.body,
    fontSize: 20,
    color: colors.crumb,
  },
  loading: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 16,
  },
  highlights: {
    gap: 28,
    paddingBottom: 24,
  },
  highlight: {
    gap: 12,
  },
  highlightHeading: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    color: colors.ink,
  },
  highlightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateChip: {
    borderRadius: 999,
    backgroundColor: colors.cream,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dateText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.bark,
  },
  crumbsAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: colors.cream,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  crumbsLabel: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.crumb,
  },
  crumbsArrow: {
    width: 14,
    height: 14,
  },
  highlightPhoto: {
    width: '100%',
    height: 228,
    borderRadius: 12,
  },
});
