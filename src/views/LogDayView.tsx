import { router, useLocalSearchParams, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { formatLoggedDay, isSameDay, parseDayParam, toDayParam } from '@/models/calendar';
import { CrumbVisibilityControl } from '@/views/components/CrumbVisibilityControl';
import { Button, Caption, Card, ListRow, PageHeader, Photo, Screen, SectionHeading } from '@/views/components/ui';
import { useCurrentUser } from '@/viewModels/users';
import { useDayLog } from '@/viewModels/crumbs';
import type { Stop } from '@/models/types';
import { colors, fonts } from '@/views/theme';

function stopDetail(stop: Stop) {
  const parts = [stop.city];
  if (stop.photoCount > 0) parts.push(stop.photoCount + ' photo' + (stop.photoCount === 1 ? '' : 's'));
  return parts.join(' · ');
}

export default function LogDayView() {
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const date = parseDayParam(dateParam) ?? new Date();
  const { data: currentUser } = useCurrentUser();
  const { data: dayLog, loading, reload } = useDayLog(date);
  const stops = dayLog?.stops ?? [];
  const dayLabel = formatLoggedDay(date);
  const title = isSameDay(date, new Date()) ? 'Today’s crumbs' : date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const addCrumb = () => router.push(('/add-crumb?date=' + toDayParam(date)) as Href);
  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24}>
      <PageHeader
        back={{ label: dateParam ? 'Calendar' : 'Home' }}
        title={{ title, fontSize: 44, lineHeight: 49.28 }}
        subtitle={(currentUser?.name ?? 'You') + ' · ' + dayLabel}
        style={styles.header}
      />

      <View style={styles.content}>
        <Button label="Add crumb" icon={require('@assets/icons/plus.svg')} onPress={addCrumb} />

        <ListRow
          icon={require('@assets/icons/calendar-row.svg')}
          title={dayLabel}
          subtitle={loading ? 'Loading crumbs…' : `${stops.length} crumb${stops.length === 1 ? '' : 's'}`}
        />

        <SectionHeading label="crumbs" fontSize={19} ruleOpacity={0.6} />
        {stops.length === 0 ? (
          <Card>
            <Caption>{loading ? 'Loading…' : 'No crumbs for this day yet. Add one to get started.'}</Caption>
          </Card>
        ) : (
          <View style={styles.timeline}>
            <View pointerEvents="none" style={styles.timelineLine} />
            {stops.map((stop) => (
              <View key={stop.id} style={styles.timelineEntry}>
                <View style={styles.timelineMarker}>
                  <View style={styles.timelineDot} />
                </View>
                <View style={styles.timelineContent}>
                  <Text style={styles.timelineTime}>{stop.time}</Text>
                  <Card style={styles.timelineCard}>
                    {stop.photo ? <Photo photo={stop.photo} style={styles.photo} /> : null}
                    <ListRow
                      icon={require('@assets/icons/map-pin-row.svg')}
                      title={stop.name}
                      subtitle={stopDetail(stop)}
                      onPress={() => router.push((`/pin/${stop.id}`) as Href)}
                    />
                    <CrumbVisibilityControl crumbId={stop.id} audience={stop.audience ?? 'private'} onUpdated={reload} compact />
                  </Card>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: 24 },
  content: { gap: 20 },
  photo: { height: 180, marginBottom: 12 },
  timeline: { position: 'relative', gap: 20 },
  timelineLine: {
    position: 'absolute',
    left: 9,
    top: 8,
    bottom: 8,
    width: 2,
    backgroundColor: colors.sand,
  },
  timelineEntry: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  timelineContent: { flex: 1, minWidth: 0, gap: 8 },
  timelineTime: {
    paddingTop: 1,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.bark,
  },
  timelineMarker: { width: 20, alignItems: 'center', paddingTop: 4 },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.crumb,
    borderWidth: 2,
    borderColor: colors.paper,
  },
  timelineCard: { width: '100%' },
});
