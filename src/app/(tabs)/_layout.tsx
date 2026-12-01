import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import { StyleSheet } from 'react-native';

export default function TabLayout() {
  return (
    <Tabs style={styles.tabs}>
      <TabSlot style={styles.slot} />
      <TabList style={styles.hiddenList}>
        <TabTrigger name="index" href="/" />
        <TabTrigger name="map" href="/map" />
        <TabTrigger name="friends" href="/friends" />
        <TabTrigger name="profile" href="/profile" />
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flex: 1,
  },
  // TabSlot's container defaults to flexShrink: 0, which lets screens outgrow the viewport and breaks scrolling.
  slot: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
  },
  hiddenList: {
    display: 'none',
  },
});
