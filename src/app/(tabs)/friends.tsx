import { router, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { confirmUnfriend, useConnections } from '@/connections';
import {
  Button,
  Divider,
  PersonRow,
  Screen,
  SearchField,
  SectionHeading,
  TitleRow,
} from '@/components/ui';
import { friendsOfFriends, getPerson, mutualLabel, useFriends, usePeopleSearch } from '@/data';
import { colors, fonts } from '@/theme';

function matchesFriend(friend: { name: string; handle: string }, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return friend.name.toLowerCase().includes(needle) || friend.handle.toLowerCase().includes(needle);
}

export default function Friends() {
  const { data: friends = [] } = useFriends();
  const [query, setQuery] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const { data: peopleResults = [] } = usePeopleSearch(query);
  const { isFriend, isRequested, requestFriend, cancelFriendRequest, unfriend, incoming, accept } = useConnections();

  const searching = query.trim().length > 0;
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
      <TitleRow title="Friends" fontSize={60} lineHeight={69} ornaments="friends" />

      <View style={styles.feed}>
        <SearchField value={query} onChangeText={setQuery} placeholder="Search friends" />

        {searching ? (
          <>
            <SectionHeading label="people" fontSize={19} ruleOpacity={0.6} />
            {peopleResults.length === 0 ? (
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
                    if (isFriend(person.id)) confirmUnfriend(person.name, () => { void runAction(person.id, () => unfriend(person.id)); });
                    else void runAction(person.id, () => isRequested(person.id) ? cancelFriendRequest(person.id) : requestFriend(person.id));
                  }}
                  onPress={() => router.push('/friend/' + person.id as Href)}
                />
              ))
            )}
          </>
        ) : (
          <>
            {incoming.length > 0 && (
              <View style={styles.suggestions}>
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
                    onPress={() => router.push('/friend/' + request.id as Href)}
                  />
                ))}
              </View>
            )}
            {visibleFriends.length > 0 && (
              <View style={styles.suggestions}>
                <SectionHeading label={`your friends · ${visibleFriends.length}`} fontSize={19} ruleOpacity={0.6} />
                {visibleFriends.map((friend) => (
                  <PersonRow
                    key={friend.id}
                    name={friend.name}
                    subtitle={`${friend.handle} · ${friend.places} places`}
                    photo={friend.avatar}
                    actionLabel="Friends"
                    actionSelected
                    onAction={() => confirmUnfriend(friend.name, () => { void runAction(friend.id, () => unfriend(friend.id)); })}
                    actionLoading={savingId === friend.id}
                    onPress={() => router.push('/friend/' + friend.id as Href)}
                  />
                ))}
              </View>
            )}

            <Button
              label="Find people"
              variant="secondary"
              trailingIcon={require('@assets/icons/arrow-cta.svg')}
              trailingIconSize={{ width: 13.332, height: 12.327 }}
              onPress={() => router.push('/people' as Href)}
            />

            <Divider />

            <Button
              label="Check out where your friends recommend"
              size="lg"
              trailingIcon={require('@assets/icons/arrow-cta.svg')}
              trailingIconSize={{ width: 13.332, height: 12.327 }}
              onPress={() => router.push('/recommend' as Href)}
              style={styles.recommendations}
            />

            {suggestedFriends.length > 0 && (
              <View style={styles.suggestions}>
                <SectionHeading label="friends of friends" fontSize={19} ruleOpacity={0.6} />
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
                        if (isFriend(person.id)) confirmUnfriend(person.name, () => { void runAction(person.id, () => unfriend(person.id)); });
                        else void runAction(person.id, () => isRequested(person.id) ? cancelFriendRequest(person.id) : requestFriend(person.id));
                      }}
                      onPress={() => router.push('/friend/' + person.id as Href)}
                    />
                  );
                })}
              </View>
            )}

          </>
        )}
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
  empty: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20.3,
    color: colors.caption,
  },
});
