import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { toDayParam } from '@/models/calendar';
import { YearCalendar } from '@/views/components/YearCalendar';
import { Caption, IconButton, PageHeader, Pill, Screen } from '@/views/components/ui';
import { countLoggedDays, currentUser, getShadedDaysByMonth } from '@/models/mockData';
import { useFriendProfile } from '@/viewModels/users';
import { useSharedDaysByMonth } from '@/viewModels/crumbs';

export default function CalendarView() {
  const { friend: friendParam } = useLocalSearchParams<{ friend?: string }>();
  const friendId = Array.isArray(friendParam) ? friendParam[0] : friendParam;
  const { data: friendData } = useFriendProfile(friendId ?? '');
  const friend = friendData?.friend ?? undefined;
  const personId = currentUser.id;
  const today = new Date();
  const [year, setYear] = useState(today.getFullYear());
  const sharedDays = useSharedDaysByMonth(friendId ?? '', year);
  const shadedDaysByMonth = friendId ? sharedDays.data ?? {} : getShadedDaysByMonth(personId, year);
  const logged = friendId
    ? Object.values(shadedDaysByMonth).reduce((total, days) => total + (days?.length ?? 0), 0)
    : countLoggedDays(personId, year);
  const years = [year - 1, year, year + 1];

  const openMonth = () => {
    if (friendId) router.replace(`/friend/${friendId}` as Href);
    else router.replace('/profile' as Href);
  };

  const openDay = (date: Date) => {
    const stamp = toDayParam(date);
    if (friendId) router.push(`/journal/${friendId}?date=${stamp}` as Href);
    else router.push(`/log-day?date=${stamp}` as Href);
  };

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
      <PageHeader
        back={{ label: friend?.name ?? (friendId ? 'Friend' : 'Profile') }}
        title={{ title: `${year}`, fontSize: 44, lineHeight: 49.28 }}
        subtitle={
          friendId
            ? `${logged} shared days · ${friend?.name ?? 'Friend'}’s year`
            : `${logged} days logged · ${currentUser.name}’s year`
        }
        style={styles.header}
      />

      <View style={styles.content}>
        <View style={styles.row}>
          <IconButton
            icon={require('@assets/icons/chevron-left.svg')}
            accessibilityLabel="Previous year"
            onPress={() => setYear((value) => value - 1)}
          />
          <View style={styles.years}>
            {years.map((value) => (
              <Pill
                key={value}
                label={String(value)}
                tone={value === year ? 'selected' : 'default'}
                onPress={() => setYear(value)}
              />
            ))}
          </View>
          <IconButton
            icon={require('@assets/icons/chevron-right.svg')}
            accessibilityLabel="Next year"
            onPress={() => setYear((value) => value + 1)}
          />
        </View>

        <View style={styles.viewToggle}>
          <Pill label="Month" onPress={openMonth} />
          <Pill label="Year" tone="selected" />
        </View>

        <YearCalendar
          year={year}
          today={year === today.getFullYear() ? today : undefined}
          shadedDaysByMonth={shadedDaysByMonth}
          onSelectMonth={openMonth}
          onSelectDay={openDay}
        />

        <Caption>
          {friendId
            ? `Shaded days are crumbs ${friend?.name ?? 'your friend'} chose to share. Open a month for the full calendar, or a day for that journal.`
            : 'Shaded days are days you logged. Open a month for the full calendar, or a day to add to that journal.'}
        </Caption>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 24,
  },
  content: {
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  years: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  viewToggle: {
    flexDirection: 'row',
    gap: 8,
  },
});
