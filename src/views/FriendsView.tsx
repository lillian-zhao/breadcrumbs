import { router, type Href } from 'expo-router';
import { useMemo, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useConnections, useUnfriendConfirmation } from '@/viewModels/ConnectionsContext';
import {
  Button,
  Divider,
  PersonRow,
  Screen,
  SearchField,
  TitleRow,
} from '@/views/components/ui';
import { friendsOfFriends, getPerson, mutualLabel } from '@/models/mockData';
import { useFriends } from '@/viewModels/friends';
import { usePeopleSearch } from '@/viewModels/users';
import { colors, fonts } from '@/views/theme';

function matchesFriend(friend: { name: string; handle: string }, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return friend.name.toLowerCase().includes(needle) || friend.handle.toLowerCase().includes(needle);
}

function CollapsibleSection({ label, count, expanded, onToggle, children }: PropsWithChildren<{
  label: string;
  count: number;
  expanded: boolean;
  onToggle: () => void;
}>) {
  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${label}`}
        accessibilityState={{ expanded }}
        onPress={onToggle}
        style={styles.sectionHeader}
      >
        <Text style={styles.sectionTitle}>{label} · {count}</Text>
        <Text style={styles.sectionChevron}>{expanded ? '⌄' : '›'}</Text>
      </Pressable>
      {expanded && <View style={styles.sectionBody}>{children}</View>}
    </View>
  );
}

export default function FriendsView() {
  const { data: friends = [], loading: friendsLoading, reload: reloadFriends } = useFriends();
  const [query, setQuery] = useState('');
  const [searchType, setSearchType] = useState<'people' | 'friends'>('people');
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const { data: peopleResults = [] } = usePeopleSearch(query);
  const { isFriend, isRequested, requestFriend, cancelFriendRequest, unfriend, incoming, outgoing, loading: connectionsLoading, accept } = useConnections();
  const { confirmUnfriend, confirmation } = useUnfriendConfirmation();

  const searching = query.trim().length > 0;
  const isExpanded = (key: string) => expandedSections[key] ?? true;
  const toggleSection = (key: string) => setExpandedSections((current) => ({ ...current, [key]: !isExpanded(key) }));
  const runAction = async (id: string, action: () => Promise<void>) => {
    if (savingId) return;
    setSavingId(id);
    try {
      await action();
    } catch (error) {
      console.warn(error);
    } finally {
      setSavingId(null);
    }
  };
  const unfriendAndRefresh = async (id: string) => {
    await unfriend(id);
    await reloadFriends();
  };

  const visibleFriends = useMemo(
    () => friends.filter((friend) => matchesFriend(friend, query)),
    [friends, query],
  );
  const suggestedFriends = useMemo(
    () =>
      friendsOfFriends.filter((suggestion) => {
        const person = getPerson(suggestion.id);
        return person && !isFriend(person.id) && matchesFriend(person, query);
      }),
    [isFriend, query],
  );

  return (
    <Screen topOffset={22} paddingHorizontal={24}>
      <TitleRow title="People" fontSize={60} lineHeight={69} ornaments="friends" />

      <View style={styles.feed}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search people" />
        <View style={styles.searchFilters} accessibilityRole="tablist">
          {(['people', 'friends'] as const).map((type) => (
            <Pressable
              key={type}
              accessibilityRole="tab"
              accessibilityState={{ selected: searchType === type }}
              onPress={() => setSearchType(type)}
              style={[styles.searchFilter, searchType === type && styles.searchFilterSelected]}
            >
              <Text style={[styles.searchFilterLabel, searchType === type && styles.searchFilterLabelSelected]}>
                {type === 'people' ? 'Search people' : 'Search friends'}
              </Text>
            </Pressable>
          ))}
        </View>

        {(friendsLoading || connectionsLoading) && (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.crumb} />
            <Text style={styles.loadingText}>Loading friends…</Text>
          </View>
        )}

        {searching ? (
          <>
            <CollapsibleSection
              label={searchType}
              count={searchType === 'people' ? peopleResults.length : visibleFriends.length}
              expanded={isExpanded('search-results')}
              onToggle={() => toggleSection('search-results')}
            >
            {searchType === 'people' ? peopleResults.length === 0 ? (
              <Text style={styles.empty}>No one matches “{query.trim()}”.</Text>
            ) : (
              peopleResults.map((person) => (
                <PersonRow
                  key={person.id}
                  name={person.name}
                  subtitle={person.handle}
                  photo={person.avatar}
                  actionLabel={isFriend(person.id) ? 'Friends' : isRequested(person.id) ? 'Requested' : 'Friend'}
                  actionSelected={isFriend(person.id) || isRequested(person.id)}
                  actionLoading={savingId === person.id}
                  onAction={() => {
                    if (isFriend(person.id)) confirmUnfriend(person.name, () => runAction(person.id, () => unfriendAndRefresh(person.id)));
                    else void runAction(person.id, () => isRequested(person.id) ? cancelFriendRequest(person.id) : requestFriend(person.id));
                  }}
                  onPress={() => router.push('/friend/' + person.id as Href)}
                />
              ))
            ) : visibleFriends.length === 0 ? (
              <Text style={styles.empty}>No friends match “{query.trim()}”.</Text>
            ) : visibleFriends.map((friend) => (
              <PersonRow
                key={friend.id}
                name={friend.name}
                subtitle={`${friend.handle} · ${friend.places} places`}
                photo={friend.avatar}
                actionLabel="Friends"
                actionSelected
                actionLoading={savingId === friend.id}
                onAction={() => confirmUnfriend(friend.name, () => runAction(friend.id, () => unfriendAndRefresh(friend.id)))}
                onPress={() => router.push('/friend/' + friend.id as Href)}
              />
            ))}
            </CollapsibleSection>
          </>
        ) : (
          <>
            <CollapsibleSection label="my friends" count={visibleFriends.length} expanded={isExpanded('my-friends')} onToggle={() => toggleSection('my-friends')}>
              {visibleFriends.length === 0 ? <Text style={styles.empty}>No friends yet.</Text> : visibleFriends.map((friend) => (
                  <PersonRow
                    key={friend.id}
                    name={friend.name}
                    subtitle={`${friend.handle} · ${friend.places} places`}
                    photo={friend.avatar}
                    actionLabel="Friends"
                    actionSelected
                    onAction={() => confirmUnfriend(friend.name, () => runAction(friend.id, () => unfriendAndRefresh(friend.id)))}
                    actionLoading={savingId === friend.id}
                    onPress={() => router.push('/friend/' + friend.id as Href)}
                  />
                ))}
            </CollapsibleSection>
            <CollapsibleSection label="incoming requests" count={incoming.length} expanded={isExpanded('incoming')} onToggle={() => toggleSection('incoming')}>
              {incoming.length === 0 ? <Text style={styles.empty}>No incoming requests.</Text> : incoming.map((request) => (
                  <PersonRow
                    key={request.id}
                    name={request.name}
                    subtitle={`${request.handle} · Requested to connect`}
                    photo={request.avatar}
                    actionLabel="Accept"
                    actionLoading={savingId === request.id}
                    onAction={() => { void runAction(request.id, async () => { await accept(request.id); await reloadFriends(); }); }}
                    onPress={() => router.push('/friend/' + request.id as Href)}
                  />
                ))}
            </CollapsibleSection>
            <CollapsibleSection label="sent requests" count={outgoing.length} expanded={isExpanded('outgoing')} onToggle={() => toggleSection('outgoing')}>
              {outgoing.length === 0 ? <Text style={styles.empty}>No sent requests.</Text> : outgoing.map((request) => (
                  <PersonRow
                    key={request.id}
                    name={request.name}
                    subtitle={`${request.handle} · Request sent`}
                    photo={request.avatar}
                    actionLabel="Cancel"
                    actionSelected
                    actionLoading={savingId === request.id}
                    onAction={() => { void runAction(request.id, () => cancelFriendRequest(request.id)); }}
                    onPress={() => router.push('/friend/' + request.id as Href)}
                  />
                ))}
            </CollapsibleSection>

            <Divider />

            <Button
              label="Check out where your friends bookmarked"
              size="lg"
              trailingIcon={require('@assets/icons/arrow-cta.svg')}
              trailingIconSize={{ width: 13.332, height: 12.327 }}
              onPress={() => router.push('/recommend' as Href)}
              style={styles.recommendations}
            />

            {suggestedFriends.length > 0 && (
              <CollapsibleSection label="friends of friends" count={suggestedFriends.length} expanded={isExpanded('suggested')} onToggle={() => toggleSection('suggested')}>
                {suggestedFriends.map((suggestion) => {
                  const person = getPerson(suggestion.id);
                  if (!person) return null;
                  return (
                    <PersonRow
                      key={person.id}
                      name={person.name}
                      subtitle={mutualLabel(suggestion.via)}
                      photo={person.avatar}
                      actionLabel={isFriend(person.id) ? 'Friends' : isRequested(person.id) ? 'Requested' : 'Friend'}
                      actionSelected={isFriend(person.id) || isRequested(person.id)}
                      actionLoading={savingId === person.id}
                      onAction={() => {
                        if (isFriend(person.id)) confirmUnfriend(person.name, () => runAction(person.id, () => unfriendAndRefresh(person.id)));
                        else void runAction(person.id, () => isRequested(person.id) ? cancelFriendRequest(person.id) : requestFriend(person.id));
                      }}
                      onPress={() => router.push('/friend/' + person.id as Href)}
                    />
                  );
                })}
              </CollapsibleSection>
            )}

          </>
        )}
        {confirmation}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  feed: {
    paddingTop: 24,
    gap: 28,
  },
  recommendations: {
    width: 352,
  },
  suggestions: {
    gap: 16,
  },
  section: { gap: 16 },
  sectionHeader: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontFamily: fonts.body, fontSize: 19, lineHeight: 25, color: colors.crumb, textTransform: 'lowercase' },
  sectionChevron: { color: colors.crumb, fontFamily: fonts.body, fontSize: 22, paddingHorizontal: 4 },
  sectionBody: { gap: 16 },
  searchFilters: { flexDirection: 'row', gap: 8, marginTop: -12 },
  searchFilter: { flex: 1, borderRadius: 24, paddingVertical: 10, alignItems: 'center', backgroundColor: colors.cream },
  searchFilterSelected: { backgroundColor: colors.crumb },
  searchFilterLabel: { fontFamily: fonts.body, color: colors.crumb, fontSize: 14 },
  searchFilterLabelSelected: { color: colors.cream },
  loading: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  loadingText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.caption,
  },
  empty: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20.3,
    color: colors.caption,
  },
});
