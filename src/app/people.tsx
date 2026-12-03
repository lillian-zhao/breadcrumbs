import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { confirmUnfriend, useConnections } from '@/connections';
import {
  Button,
  Caption,
  PageHeader,
  PersonRow,
  Screen,
  SearchField,
  SectionHeading,
  StatusMessage,
} from '@/components/ui';
import {
  currentUser,
  friendsOfFriends,
  getPerson,
  matchesPersonQuery,
  mutualLabel,
  useFriends,
  usePeopleSearch,
} from '@/data';

export default function People() {
  const [query, setQuery] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const { isFriend, isRequested, requestFriend, cancelFriendRequest, unfriend, friendIds, incoming, accept } = useConnections();
  const { data: friends = [] } = useFriends();
  const searching = query.trim().length > 0;
  const { data: searchResults = [] } = usePeopleSearch(query);
  const familiarFaces = useMemo(
    () =>
      friends.filter(
        (person) =>
          !isFriend(person.id) &&
          !friendsOfFriends.some((suggestion) => suggestion.id === person.id) &&
          matchesPersonQuery(person, query),
      ),
    [friends, isFriend, query],
  );
  const suggestedFriends = useMemo(
    () =>
      friendsOfFriends.filter((suggestion) => {
        const person = getPerson(suggestion.id);
        return person && !isFriend(person.id) && matchesPersonQuery(person, query);
      }),
    [isFriend, query],
  );
  const visibleFriends = useMemo(() => friends.filter((person) => matchesPersonQuery(person, query)), [friends, query]);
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

  return (
    <Screen edge="safeArea" topOffset={24} paddingHorizontal={24} contentWidth={402}>
      <PageHeader
        back={{ label: 'Profile' }}
        title={{ title: 'Your people', fontSize: 44, lineHeight: 49.28 }}
        subtitle={`${currentUser.name} · ${currentUser.handle}`}
        style={styles.header}
      />

      <View style={styles.content}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search people" />

        {incoming.length > 0 && (
          <>
            <SectionHeading label={`friend requests · ${incoming.length}`} fontSize={19} ruleOpacity={0.6} />
            {incoming.map((request) => (
              <PersonRow
                key={request.id}
                name={request.name}
                subtitle={`${request.handle} · Requested to connect`}
                photo={request.avatar}
                actionLabel="Accept"
                actionLoading={savingId === request.id}
                onAction={() => { void runAction(request.id, () => accept(request.id)); }}
                onPress={() => router.push(`/friend/${request.id}` as Href)}
              />
            ))}
          </>
        )}

        {searching ? (
          <>
            <SectionHeading label="people" fontSize={19} ruleOpacity={0.6} />
            {searchResults.length === 0 ? (
              <Caption>No one matches “{query.trim()}”. Try a name or @handle.</Caption>
            ) : (
              searchResults.map((person) => (
                <PersonRow
                  key={person.id}
                  name={person.name}
                  subtitle={
                    isFriend(person.id) ? `${person.handle} · Friends` : person.handle
                  }
                  photo={person.avatar}
                  actionLabel={isFriend(person.id) ? 'Friends' : isRequested(person.id) ? 'Requested' : 'Friend'}
                  actionSelected={isFriend(person.id) || isRequested(person.id)}
                  actionLoading={savingId === person.id}
                  onAction={() => {
                    if (isFriend(person.id)) confirmUnfriend(person.name, () => { void runAction(person.id, () => unfriend(person.id)); });
                    else void runAction(person.id, () => isRequested(person.id) ? cancelFriendRequest(person.id) : requestFriend(person.id));
                  }}
                  onPress={() => router.push(`/friend/${person.id}` as Href)}
                />
              ))
            )}
          </>
        ) : (
          <>
            <SectionHeading label={`friends · ${friendIds.size}`} fontSize={19} ruleOpacity={0.6} />
            {visibleFriends.map((person) => (
              <PersonRow key={person.id} name={person.name} subtitle={person.handle + ' · Friends'} photo={person.avatar}
                actionLabel="Friends" actionSelected
                onAction={() => confirmUnfriend(person.name, () => { void runAction(person.id, () => unfriend(person.id)); })}
                actionLoading={savingId === person.id}
                onPress={() => router.push(`/friend/${person.id}` as Href)} />
            ))}
          </>
        )}

        <StatusMessage
          icon={require('@assets/icons/info.svg')}
          title="A small circle, good discoveries"
          body="Being friends doesn’t unlock private crumbs. Everyone chooses what they share."
        />

        {!searching && suggestedFriends.length > 0 && (
          <>
            <SectionHeading label="friends of friends" fontSize={19} ruleOpacity={0.6} />
            <Caption>People your friends know. Send a friend request to connect.</Caption>
            {suggestedFriends.map((suggestion) => {
              const person = getPerson(suggestion.id);
              if (!person) return null;
              return (
                <PersonRow
                  key={person.id}
                  name={person.name}
                  subtitle={`${person.handle} · ${mutualLabel(suggestion.via)}`}
                  photo={person.avatar}
                  actionLabel={isFriend(person.id) ? 'Friends' : isRequested(person.id) ? 'Requested' : 'Friend'}
                  actionSelected={isFriend(person.id) || isRequested(person.id)}
                  actionLoading={savingId === person.id}
                  onAction={() => {
                    if (isFriend(person.id)) confirmUnfriend(person.name, () => { void runAction(person.id, () => unfriend(person.id)); });
                    else void runAction(person.id, () => isRequested(person.id) ? cancelFriendRequest(person.id) : requestFriend(person.id));
                  }}
                  onPress={() => router.push(`/friend/${person.id}` as Href)}
                />
              );
            })}
          </>
        )}

        {!searching && familiarFaces.length > 0 && (
          <>
            <SectionHeading label="find a familiar face" fontSize={19} ruleOpacity={0.6} />
            {familiarFaces.map((person) => (
              <PersonRow
                key={person.id}
                name={person.name}
                subtitle={person.handle}
                photo={person.avatar}
                actionLabel={isFriend(person.id) ? 'Friends' : isRequested(person.id) ? 'Requested' : 'Friend'}
                actionSelected={isFriend(person.id) || isRequested(person.id)}
                actionLoading={savingId === person.id}
                onAction={() => {
                  if (isFriend(person.id)) confirmUnfriend(person.name, () => { void runAction(person.id, () => unfriend(person.id)); });
                  else void runAction(person.id, () => isRequested(person.id) ? cancelFriendRequest(person.id) : requestFriend(person.id));
                }}
                onPress={() => router.push(`/friend/${person.id}` as Href)}
              />
            ))}
          </>
        )}

        <Button label="Back to Profile" variant="secondary" onPress={() => router.back()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 24,
  },
  content: {
    gap: 22,
  },
});
