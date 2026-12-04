import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DayMap } from '@/components/DayMap';
import { TourAnchor } from '@/components/TourOverlay';
import { PageHeader, SegmentedControl } from '@/components/ui';
import { colors, fonts, radii } from '@/theme';

type MapView = 'mine' | 'friends' | 'all';
type DateBound = 'from' | 'to';

function getDefaultDateRange() {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 6);
  return { from, to };
}

function dateKey(date: Date | null) {
  if (!date) return undefined;
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function displayDate(date: Date | null) {
  return date?.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) ?? 'Choose date';
}

function isBeforeDate(date: Date, minimum: Date | null) {
  if (!minimum) return false;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
    < new Date(minimum.getFullYear(), minimum.getMonth(), minimum.getDate()).getTime();
}

export default function MapScreen() {
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<MapView>('mine');
  const [defaultDateRange] = useState(getDefaultDateRange);
  const [fromDate, setFromDate] = useState<Date | null>(defaultDateRange.from);
  const [toDate, setToDate] = useState<Date | null>(defaultDateRange.to);
  const [activeDateBound, setActiveDateBound] = useState<DateBound | null>(null);
  const [draftDate, setDraftDate] = useState(new Date());
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [dateFilterExpanded, setDateFilterExpanded] = useState(false);

  const selectedDate = (bound: DateBound) => (bound === 'from' ? fromDate : toDate);
  const saveDate = (bound: DateBound, date: Date | null) => {
    if (bound === 'from') {
      setFromDate(date);
      if (date && toDate && isBeforeDate(toDate, date)) setToDate(date);
    } else if (!date || !isBeforeDate(date, fromDate)) {
      setToDate(date);
    }
  };
  const openDateSelector = (bound: DateBound) => {
    const currentDate = selectedDate(bound) ?? new Date();
    setDraftDate(currentDate);
    setCalendarMonth(new Date(currentDate.getFullYear(), currentDate.getMonth(), 1));
    setActiveDateBound(bound);
  };
  const monthStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const calendarCells = Array.from(
    { length: monthStart.getDay() + new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate() },
    (_, index) => index < monthStart.getDay() ? null : index - monthStart.getDay() + 1,
  );
  const dateSummary = fromDate && toDate
    ? `${displayDate(fromDate)} – ${displayDate(toDate)}`
    : fromDate
      ? `From ${displayDate(fromDate)}`
      : toDate
        ? `Through ${displayDate(toDate)}`
        : 'All dates';

  return (
    <View style={styles.screen}>
      <PageHeader
        back={{ raised: true }}
        title={{ title: 'Map', fontSize: 64, lineHeight: 70.4, ornaments: 'map', height: 78 }}
        subtitle={fromDate || toDate ? `Showing crumbs ${dateSummary}` : 'Showing all crumbs'}
        gap={14}
        style={[styles.header, {
          paddingTop: insets.top + 18,
          paddingBottom: dateFilterExpanded ? 48 : 40,
          height: insets.top + (dateFilterExpanded ? 392 : 312),
        }]}
      >
        <SegmentedControl
          variant="track"
          style={styles.mapOptions}
          segments={[
            { value: 'mine', label: 'Mine' },
            { value: 'friends', label: 'Friends' },
            { value: 'all', label: 'All' },
          ]}
          value={view}
          onChange={setView}
        />
        <Pressable
          style={styles.dateDropdown}
          onPress={() => setDateFilterExpanded((expanded) => !expanded)}
          accessibilityRole="button"
          accessibilityState={{ expanded: dateFilterExpanded }}
          accessibilityLabel={`Date range, ${dateSummary}. ${dateFilterExpanded ? 'Hide' : 'Show'} date selectors`}
        >
          <Text style={styles.dateDropdownLabel}>Date range · {dateSummary}</Text>
          <Text style={styles.dropdownChevron}>{dateFilterExpanded ? '⌃' : '⌄'}</Text>
        </Pressable>
        {dateFilterExpanded && (
          <View style={styles.dateRange}>
            <View style={styles.dateField}>
              <Text style={styles.dateLabel}>From</Text>
              <Pressable style={styles.dateSelector} onPress={() => openDateSelector('from')} accessibilityRole="button" accessibilityLabel={`Filter crumbs from ${displayDate(fromDate)}`}>
                <Text numberOfLines={1} style={[styles.dateText, !fromDate && styles.datePlaceholder]}>{displayDate(fromDate)}</Text>
              </Pressable>
            </View>
            <View style={styles.dateField}>
              <Text style={styles.dateLabel}>To</Text>
              <Pressable style={styles.dateSelector} onPress={() => openDateSelector('to')} accessibilityRole="button" accessibilityLabel={`Filter crumbs to ${displayDate(toDate)}`}>
                <Text numberOfLines={1} style={[styles.dateText, !toDate && styles.datePlaceholder]}>{displayDate(toDate)}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </PageHeader>

      <TourAnchor id="tour-map" style={styles.mapArea}>
        <DayMap
          variant={view}
          fromDate={dateKey(fromDate)}
          toDate={dateKey(toDate)}
          onSelectPin={(id, friendId) => {
            if (friendId) {
              router.push(`/crumb/${id}?friend=${friendId}` as Href);
              return;
            }
            router.push(`/pin/${id}` as Href);
          }}
        />
      </TourAnchor>

      <Modal visible={activeDateBound !== null} transparent animationType="fade" onRequestClose={() => setActiveDateBound(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.dateModal}>
            <Text style={styles.modalTitle}>{activeDateBound === 'from' ? 'Start date' : 'End date'}</Text>
            <View style={styles.calendarHeader}>
              <Pressable
                onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1))}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                hitSlop={8}
              >
                <Text style={styles.monthArrow}>‹</Text>
              </Pressable>
              <Text style={styles.monthTitle}>{calendarMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Text>
              <Pressable
                onPress={() => setCalendarMonth(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1))}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                hitSlop={8}
              >
                <Text style={styles.monthArrow}>›</Text>
              </Pressable>
            </View>
            <View style={styles.weekdayRow}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((weekday, index) => (
                <View key={`${weekday}-${index}`} style={styles.calendarCell}>
                  <Text style={styles.weekdayText}>{weekday}</Text>
                </View>
              ))}
            </View>
            <View style={styles.calendarGrid}>
              {calendarCells.map((day, index) => {
                if (day === null) return <View key={`empty-${index}`} style={styles.calendarCell} />;
                const candidateDate = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day);
                const isDisabled = activeDateBound === 'to' && isBeforeDate(candidateDate, fromDate);
                const isSelected = draftDate.getFullYear() === calendarMonth.getFullYear()
                  && draftDate.getMonth() === calendarMonth.getMonth()
                  && draftDate.getDate() === day;
                return (
                  <Pressable
                    key={day}
                    style={[styles.calendarCell, styles.dayCell, isSelected && styles.selectedDay, isDisabled && styles.disabledDay]}
                    onPress={() => { if (!isDisabled) setDraftDate(candidateDate); }}
                    disabled={isDisabled}
                    accessibilityRole="button"
                    accessibilityLabel={candidateDate.toLocaleDateString()}
                    accessibilityState={{ selected: isSelected, disabled: isDisabled }}
                  >
                    <Text style={[styles.dayText, isSelected && styles.selectedDayText, isDisabled && styles.disabledDayText]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => {
                  if (activeDateBound) saveDate(activeDateBound, null);
                  setActiveDateBound(null);
                }}
                accessibilityRole="button"
              >
                <Text style={styles.modalActionText}>Clear</Text>
              </Pressable>
              <View style={styles.modalRightActions}>
                <Pressable onPress={() => setActiveDateBound(null)} accessibilityRole="button">
                  <Text style={styles.modalActionText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (activeDateBound) saveDate(activeDateBound, draftDate);
                    setActiveDateBound(null);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.modalActionText}>Done</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  header: {
    paddingHorizontal: 24,
    overflow: 'hidden',
  },
  mapOptions: { width: '100%', alignSelf: 'stretch' },
  dateDropdown: {
    minHeight: 42,
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.sand,
    borderRadius: radii.card,
    backgroundColor: colors.cream,
  },
  dateDropdownLabel: { flex: 1, color: colors.ink, fontFamily: fonts.bodyMedium, fontSize: 14 },
  dropdownChevron: { marginLeft: 8, color: colors.bark, fontFamily: fonts.bodySemiBold, fontSize: 20 },
  dateRange: { flexDirection: 'row', gap: 12, marginTop: 8 },
  dateField: { flex: 1, gap: 4 },
  dateLabel: { color: colors.bark, fontFamily: fonts.bodyMedium, fontSize: 12 },
  dateSelector: {
    height: 40,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: colors.sand,
    borderRadius: radii.card,
    backgroundColor: colors.cream,
  },
  dateText: { color: colors.ink, fontFamily: fonts.body, fontSize: 13 },
  datePlaceholder: { color: colors.muted },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.42)' },
  dateModal: { borderRadius: radii.control, padding: 16, backgroundColor: colors.paper, maxWidth: 380, width: '100%', alignSelf: 'center' },
  modalTitle: { color: colors.ink, fontFamily: fonts.bodySemiBold, fontSize: 17 },
  calendarHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 4 },
  monthTitle: { color: colors.ink, fontFamily: fonts.bodySemiBold, fontSize: 16 },
  monthArrow: { width: 36, textAlign: 'center', color: colors.bark, fontSize: 30, lineHeight: 34 },
  weekdayRow: { flexDirection: 'row' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calendarCell: { width: '14.2857%', height: 38, alignItems: 'center', justifyContent: 'center' },
  dayCell: { borderRadius: 20 },
  weekdayText: { color: colors.caption, fontFamily: fonts.bodyMedium, fontSize: 12 },
  dayText: { color: colors.ink, fontFamily: fonts.body, fontSize: 14 },
  selectedDay: { backgroundColor: colors.crumb },
  selectedDayText: { color: colors.white, fontFamily: fonts.bodySemiBold },
  disabledDay: { opacity: 0.35 },
  disabledDayText: { color: colors.muted },
  modalActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10 },
  modalRightActions: { flexDirection: 'row', gap: 20 },
  modalActionText: { color: colors.bark, fontFamily: fonts.bodySemiBold, fontSize: 15 },
  mapArea: {
    flex: 1,
    overflow: 'hidden',
  },
});
