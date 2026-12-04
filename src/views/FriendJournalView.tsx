import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { formatLoggedDay, isSameDay, parseDayParam } from '@/models/calendar';
import { Button, Caption, ListRow, PageHeader, Pill, Screen, SectionHeading } from '@/views/components/ui';
import { useFriendProfile } from '@/viewModels/users';
import { useSharedDayLog } from '@/viewModels/crumbs';

export default function FriendJournalView() {
  const { id, date: dateParam } = useLocalSearchParams<{ id: string; date?: string }>();
  const friendId = Array.isArray(id) ? id[0] : id;
  const date = parseDayParam(dateParam);
  const { data: profile } = useFriendProfile(friendId ?? '');
  const { data: day, loading, error } = useSharedDayLog(friendId ?? '', date ?? new Date(0));
  const friend = profile?.friend;
  const isToday = date ? isSameDay(date, new Date()) : false;
  const title = date && !isToday ? date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : 'Today’s crumbs';

  if (!date || !friend) {
    return (
      <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
        <PageHeader back={{ label: 'Back' }} title={{ title: 'Shared journal', fontSize: 44, lineHeight: 49.28 }} />
        <Caption>{loading ? 'Loading shared crumbs…' : 'This journal isn’t available.'}</Caption>
      </Screen>
    );
  }

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24} withTabBar={false}>
      <PageHeader
        back={{ label: friend.name }}
        title={{ title, fontSize: 44, lineHeight: 49.28 }}
        subtitle={`${friend.name} · ${formatLoggedDay(date)}`}
        style={styles.header}
      />
      <View style={styles.content}>
        <Pill label="Friends · Shared with you" icon={require('@assets/icons/users.svg')} tintIcons tone="selected" />
        <SectionHeading label="public crumbs this day" fontSize={19} ruleOpacity={0.6} />
        {loading ? <Caption>Loading shared crumbs…</Caption> : error ? <Caption>Could not load this day.</Caption> : day?.stops.length ? (
          day.stops.map((stop) => (
            <ListRow
              key={stop.id}
              title={stop.name}
              subtitle={`${stop.time} · ${stop.city} · ${stop.photoCount} ${stop.photoCount === 1 ? 'photo' : 'photos'}`}
              actionLabel="View crumb"
              onAction={() => router.push(`/crumb/${stop.id}?friend=${friend.id}` as Href)}
            />
          ))
        ) : (
          <Caption>{friend.name} has no crumbs shared with you on this day.</Caption>
        )}
        <Button label="View calendar" variant="secondary" onPress={() => router.push(`/calendar?friend=${friend.id}` as Href)} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: 24 },
  content: { gap: 22 },
});
