import { router, useLocalSearchParams, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatLoggedDay } from '@/models/calendar';
import { CrumbDeleteControl } from '@/views/components/CrumbDeleteControl';
import { CrumbMemory } from '@/views/components/CrumbMemory';
import { CrumbVisibilityControl } from '@/views/components/CrumbVisibilityControl';
import {
  Avatar,
  Button,
  Caption,
  Card,
  IconButton,
  ListRow,
  PageHeader,
  Photo,
  Pill,
  Screen,
  SectionHeading,
} from '@/views/components/ui';
import { toggleLocationBookmark, useSavedPlaces } from '@/viewModels/places';
import { useCrumbDetails, useSharedCrumbDetails } from '@/viewModels/crumbs';
import { colors, fonts } from '@/views/theme';

export default function CrumbDetailsView() {
  const { id, friend: friendParam } = useLocalSearchParams<{ id: string; friend?: string }>();
  const crumbId = Array.isArray(id) ? id[0] : id;
  const friendId = Array.isArray(friendParam) ? friendParam[0] : friendParam;
  const { data: details, loading, error } = useSharedCrumbDetails(friendId ?? '', crumbId ?? '');
  const { data: ownDetails, loading: ownLoading, error: ownError, reload: reloadOwnDetails } = useCrumbDetails(friendId ? '' : crumbId ?? '');
  const { data: savedPlaces = [], reload: reloadSavedPlaces } = useSavedPlaces();

  if (!friendId && ownDetails) {
    const { crumb, date, stops } = ownDetails;
    const time = crumb.visitedAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const isBookmarked = savedPlaces.some((place) => place.category === 'Location' && place.name === crumb.placeName && place.city === crumb.city);
    return (
      <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
        <PageHeader
          back={{ label: 'Today’s crumbs' }}
          title={{ title: crumb.placeName, fontSize: 44, lineHeight: 49.28 }}
          titleAction={(
            <View style={styles.headerActions}>
              <CrumbVisibilityControl crumbId={crumb.id} audience={crumb.audience} onUpdated={reloadOwnDetails} compact />
            <IconButton
              icon={isBookmarked ? require('@assets/icons/bookmark-filled.svg') : require('@assets/icons/bookmark.svg')}
              variant="bare"
              selected={isBookmarked}
              accessibilityLabel={isBookmarked ? `Remove bookmark for ${crumb.placeName}` : `Bookmark ${crumb.placeName}`}
              onPress={() => void toggleLocationBookmark({ name: crumb.placeName, city: crumb.city, photoPath: null }).then(reloadSavedPlaces)}
            />
            </View>
          )}
          subtitle={formatLoggedDay(date)}
          style={styles.header}
        />
        <View style={styles.content}>
          <CrumbMemory
            photo={crumb.photo}
            placeName={crumb.placeName}
            city={crumb.city}
            time={time}
            note={crumb.note}
          />
          <Button
            label="Edit this crumb"
            variant="secondary"
            icon={require('@assets/icons/locate-fixed.svg')}
            onPress={() => router.push(`/edit-location?stop=${crumb.id}` as Href)}
          />
          <SectionHeading label="other crumbs that day" fontSize={19} ruleOpacity={0.6} />
          {stops.length ? stops.map((stop) => (
            <ListRow
              key={stop.id}
              title={stop.name}
              subtitle={`${stop.time} · ${stop.city} · ${stop.photoCount} ${stop.photoCount === 1 ? 'photo' : 'photos'}`}
              actionLabel="View"
              onAction={() => router.push(`/crumb/${stop.id}` as Href)}
            />
          )) : <Caption>No other crumbs from this day.</Caption>}
          <CrumbDeleteControl crumbId={crumb.id} onDeleted={() => router.back()} />
        </View>
      </Screen>
    );
  }

  if (!friendId && !ownDetails) {
    return (
      <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
        <PageHeader back={{ label: 'Today’s crumbs' }} title={{ title: 'Crumb', fontSize: 44, lineHeight: 49.28 }} />
        <Caption>{ownLoading ? 'Loading this crumb…' : ownError ? 'Could not load this crumb.' : 'This crumb is unavailable.'}</Caption>
      </Screen>
    );
  }

  if (!details) {
    return (
      <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
        <PageHeader back={{ label: 'Map' }} title={{ title: 'Shared crumb', fontSize: 44, lineHeight: 49.28 }} />
        <Caption>
          {loading
            ? 'Loading this shared crumb…'
            : error
              ? 'Could not load this crumb.'
              : 'This crumb is unavailable or was not shared with you.'}
        </Caption>
      </Screen>
    );
  }

  const { friend, crumb, date, stops } = details;
  const time = crumb.visitedAt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
      <PageHeader
        back={{ label: friend.name }}
        title={{ title: crumb.placeName, fontSize: 44, lineHeight: 49.28 }}
        subtitle={`${friend.name}’s crumb · ${formatLoggedDay(date)}`}
        style={styles.header}
      />

      <View style={styles.content}>
        <View style={styles.author}>
          <Pressable
            style={styles.authorProfile}
            onPress={() => router.push(`/friend/${friend.id}` as Href)}
            accessibilityRole="button"
            accessibilityLabel={`View ${friend.name}’s profile`}
          >
            <Avatar photo={friend.avatar} size={52} />
            <View style={styles.authorText}>
              <Text style={styles.authorName}>{friend.name}</Text>
              <Caption>
                {friend.handle} · {crumb.city}
              </Caption>
            </View>
          </Pressable>
        </View>

        {crumb.photo.source ? <Photo photo={crumb.photo} style={styles.hero} /> : <Caption>No picture.</Caption>}
        <Caption>{time} · A stop {friend.name} chose to share. Private stops stay hidden.</Caption>

        <Card>
          <Pill label="Shared with friends" icon={require('@assets/icons/users.svg')} tintIcons tone="selected" />
          <Text style={styles.note}>{crumb.note || 'No note added.'}</Text>
          <ListRow title={crumb.placeName} subtitle={`${crumb.city} · ${time}`} />
        </Card>

        <SectionHeading label="other shared crumbs that day" fontSize={19} ruleOpacity={0.6} />
        {stops.length > 0 ? (
          stops.map((stop) => (
            <ListRow
              key={stop.id}
              title={stop.name}
              subtitle={`${stop.time} · ${stop.city} · ${stop.photoCount} ${stop.photoCount === 1 ? 'photo' : 'photos'}`}
              actionLabel="View"
              onAction={() => router.push(`/crumb/${stop.id}?friend=${friend.id}` as Href)}
            />
          ))
        ) : (
          <Caption>No other shared crumbs from this day.</Caption>
        )}

        <Button
          label="See shared pins on map"
          variant="secondary"
          icon={require('@assets/icons/map-pin-row.svg')}
          onPress={() => router.push(`/map-day/${friend.id}` as Href)}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 24,
  },
  headerActions: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  content: {
    gap: 22,
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authorProfile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  authorText: {
    flex: 1,
    gap: 4,
  },
  authorName: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    color: colors.ink,
  },
  hero: {
    height: 284,
  },
  note: {
    fontFamily: fonts.display,
    fontSize: 22,
    lineHeight: 26,
    color: colors.ink,
  },
});
