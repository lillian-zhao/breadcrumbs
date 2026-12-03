import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatLoggedDay, isSameDay, parseDayParam, toDayParam } from '@/components/calendar';
import { Button, Caption, Card, ListRow, PageHeader, Photo, Pill, Screen, SectionHeading } from '@/components/ui';
import { setCrumbAudience, useCurrentUser, useDayLog } from '@/data';
import type { Stop } from '@/data';
import { colors, fonts } from '@/theme';

function stopDetail(stop: Stop) {
  const parts = [stop.city];
  if (stop.photoCount > 0) parts.push(stop.photoCount + ' photo' + (stop.photoCount === 1 ? '' : 's'));
  return parts.join(' · ');
}

export default function LogDay() {
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const date = parseDayParam(dateParam) ?? new Date();
  const { data: currentUser } = useCurrentUser();
  const { data: dayLog, loading, reload } = useDayLog(date);
  const [updatingId, setUpdatingId] = useState<string>();
  const [audienceError, setAudienceError] = useState<string>();
  const stops = dayLog?.stops ?? [];
  const dayLabel = formatLoggedDay(date);
  const title = isSameDay(date, new Date()) ? 'Today’s crumbs' : date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const addCrumb = () => router.push(('/add-crumb?date=' + toDayParam(date)) as Href);
  const toggleAudience = async (stop: Stop) => {
    if (!stop.audience || updatingId) return;
    setUpdatingId(stop.id);
    setAudienceError(undefined);
    try {
      await setCrumbAudience(stop.id, stop.audience === 'friends' ? 'private' : 'friends');
      reload();
    } catch (error) {
      console.warn(error);
      setAudienceError('Could not update this crumb’s visibility. Try again.');
    } finally {
      setUpdatingId(undefined);
    }
  };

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

        {dayLog?.note ? (
          <Card>
            <Caption>Note for this day</Caption>
            <Text style={styles.note}>{dayLog.note}</Text>
          </Card>
        ) : null}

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
                    <Pill
                      label={stop.audience === 'friends' ? 'Shared with friends' : 'Private'}
                      icon={stop.audience === 'friends' ? require('@assets/icons/users.svg') : require('@assets/icons/lock.svg')}
                      tintIcons
                      tone={stop.audience === 'friends' ? 'selected' : 'outline'}
                    />
                    <ListRow
                      icon={require('@assets/icons/map-pin-row.svg')}
                      title={stop.name}
                      subtitle={stopDetail(stop)}
                      onPress={() => router.push((`/crumb/${stop.id}`) as Href)}
                    />
                    <Pill
                      size="chip"
                      label={updatingId === stop.id ? 'Saving…' : stop.audience === 'friends' ? 'Make private' : 'Share with friends'}
                      onPress={updatingId ? undefined : () => void toggleAudience(stop)}
                      accessibilityLabel={stop.audience === 'friends' ? 'Make this crumb private' : 'Share this crumb with friends'}
                    />
                  </Card>
                </View>
              </View>
            ))}
          </View>
        )}
        {audienceError ? <Caption>{audienceError}</Caption> : null}

      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: 24 },
  content: { gap: 20 },
  note: { fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.ink },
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
