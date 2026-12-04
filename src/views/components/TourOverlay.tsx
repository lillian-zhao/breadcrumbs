import { router, useFocusEffect, usePathname, type Href } from 'expo-router';
import {
  createContext,
  use,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
  type ReactNode,
} from 'react';
import {
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type HostInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/viewModels/SessionContext';
import { colors, fonts } from '@/views/theme';

import { Image } from 'expo-image';

type Rect = { x: number; y: number; width: number; height: number };

type TourStep = {
  href: string;
  title: string;
  body: string;
  kicker: string;
  next: string;
  skip: string | null;
  target: string;
  /** Where the coach card sits relative to the spotlight. */
  place: 'below' | 'above';
  /** Pointer offset from the card’s left edge. */
  pointer: number;
};

const ink = '#3b2a1a';
const rust = '#a23c23';
const ivory = '#fff9eb';
const mute = '#6d5239';
const cardLine = '#d6c6a8';
const spotlight = '#d46642';
const scrim = 'rgba(51, 35, 22, 0.4)';

const steps: TourStep[] = [
  {
    href: '/',
    target: 'home-note',
    place: 'below',
    pointer: 47,
    kicker: '1 of 5  ·  HOME',
    title: 'Start here each day',
    body: 'Home is where your day starts. Tap “note today’s crumb!” to leave your first stop.',
    next: 'Leave a crumb',
    skip: 'Skip tour',
  },
  {
    href: '/tour-crumb',
    target: 'tour-crumb-form',
    place: 'below',
    pointer: 46,
    kicker: '2 of 5  ·  ADD A CRUMB',
    title: 'Place, photo, and note',
    body: 'Pick a place, add a photo, and write a note. A crumb is Only me by default. Choose Friends to share just this stop.',
    next: 'See the map',
    skip: 'Skip tour',
  },
  {
    href: '/map',
    target: 'tour-map',
    place: 'below',
    pointer: 220,
    kicker: '3 of 5  ·  MAP',
    title: 'See where you’ve been',
    body: 'Your saved stops show up here. Private days stay off the map.',
    next: 'Next: profile',
    skip: 'Skip tour',
  },
  {
    href: '/edit-profile',
    target: 'profile-photo',
    place: 'below',
    pointer: 160,
    kicker: '4 of 5  ·  PROFILE  /  OPTIONAL',
    title: 'Add a profile photo',
    body: 'Use “Change profile photo” in this editor, or leave it for another day.',
    next: 'Next: privacy',
    skip: 'Skip setup',
  },
  {
    href: '/visibility',
    target: 'tour-visibility',
    place: 'above',
    pointer: 51,
    kicker: '5 of 5  ·  PRIVACY  /  OPTIONAL',
    title: 'Choose who can find you',
    body: 'Choose Everyone (Public), Friends only, or Only me. This never changes who can see a private crumb.',
    next: 'Finish tour',
    skip: null,
  },
];

const tabs = new Set(['/', '/map', '/friends', '/profile']);

type TourApi = {
  register: (id: string, rect: Rect) => void;
  unregister: (id: string) => void;
};

const TourApiContext = createContext<TourApi | null>(null);
const TourTargetsContext = createContext<Record<string, Rect>>({});

export function TourProvider({ children }: PropsWithChildren) {
  const [targets, setTargets] = useState<Record<string, Rect>>({});
  const register = useCallback((id: string, rect: Rect) => {
    setTargets((current) => {
      const previous = current[id];
      if (
        previous &&
        previous.x === rect.x &&
        previous.y === rect.y &&
        previous.width === rect.width &&
        previous.height === rect.height
      ) {
        return current;
      }
      return { ...current, [id]: rect };
    });
  }, []);
  const unregister = useCallback((id: string) => {
    setTargets((current) => {
      if (!(id in current)) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }, []);
  const api = useMemo(() => ({ register, unregister }), [register, unregister]);

  return (
    <TourApiContext.Provider value={api}>
      <TourTargetsContext.Provider value={targets}>{children}</TourTargetsContext.Provider>
    </TourApiContext.Provider>
  );
}

/** Wraps a real control so the tour can leave a bright hole around it. */
export function TourAnchor({ id, children, style }: { id: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const api = use(TourApiContext);
  const { onboarding } = useSession();
  const hostRef = useRef<HostInstance | null>(null);

  const measure = useCallback(() => {
    if (onboarding !== 'needed') return;
    hostRef.current?.measureInWindow((x, y, width, height) => {
      if (width < 1 || height < 1) return;
      api?.register(id, {
        x: Math.round(x),
        y: Math.round(y),
        width: Math.round(width),
        height: Math.round(height),
      });
    });
  }, [api, id, onboarding]);

  useFocusEffect(
    useCallback(() => {
      if (onboarding !== 'needed') return undefined;
      const frame = requestAnimationFrame(measure);
      const timer = setTimeout(measure, 400);
      return () => {
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        api?.unregister(id);
      };
    }, [api, id, measure, onboarding]),
  );

  return (
    <View ref={hostRef} onLayout={measure} collapsable={false} style={style}>
      {children}
    </View>
  );
}

function isTab(href: string) {
  return tabs.has(href);
}

const trailDots = [
  { left: 20, top: 261, size: 5 },
  { left: 34, top: 276, size: 6 },
  { left: 53, top: 286, size: 7 },
  { left: 75, top: 290, size: 8 },
  { left: 99, top: 288, size: 6 },
  { left: 119, top: 280, size: 5 },
];

function Welcome({ onStart, onSkip, busy }: { onStart: () => void; onSkip: () => void; busy: boolean }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.welcome, { paddingTop: insets.top + 16, paddingBottom: Math.max(insets.bottom, 16) }]}>
      <View style={styles.eyebrow}>
        <Text style={styles.eyebrowLabel}>YOUR FIRST DAY</Text>
        <View style={styles.eyebrowRule} />
      </View>
      <Text style={styles.welcomeTitle}>welcome to{'\n'}Breadcrumbs.</Text>
      <Text style={styles.welcomeSub}>we’re glad you’re here!</Text>
      <View style={styles.collage}>
        <View style={[styles.print, styles.printLeft]}>
          <Image source={require('@assets/photos/bubble-tea.png')} style={styles.printPhoto} contentFit="cover" />
          <Text style={styles.printCaption}>01  /  a little pick-me-up</Text>
        </View>
        <Image source={require('@assets/shapes/crumb-ornaments-page.svg')} style={styles.ornaments} />
        <View style={[styles.print, styles.printRight]}>
          <Image source={require('@assets/photos/dessert-cups.png')} style={styles.printPhoto} contentFit="cover" />
          <Text style={styles.printCaption}>02  /  a sweet little day</Text>
        </View>
        {trailDots.map((dot) => (
          <View key={dot.left} style={[styles.trailDot, { left: dot.left, top: dot.top, width: dot.size, height: dot.size, borderRadius: dot.size / 2 }]} />
        ))}
      </View>
      <View style={styles.welcomeActions}>
        <Text style={styles.welcomeBody}>Save the places you go and the little moments you want to remember.</Text>
        <Pressable style={styles.welcomeButton} onPress={busy ? undefined : onStart} accessibilityRole="button">
          <Text style={styles.welcomeButtonLabel}>Let’s take a look around</Text>
        </Pressable>
        <Pressable style={styles.welcomeSkip} onPress={busy ? undefined : onSkip} accessibilityRole="button">
          <Text style={styles.welcomeSkipLabel}>{busy ? 'Skipping…' : 'Skip the tour'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Progress({ index }: { index: number }) {
  return (
    <View style={styles.progress}>
      {steps.map((step, dot) => (
        <View key={step.href} style={dot === index ? styles.progressActive : styles.progressDot} />
      ))}
    </View>
  );
}

export function TourOverlay({ goToTab }: { goToTab: (href: string) => void }) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const pathname = usePathname();
  const targets = useContext(TourTargetsContext);
  const { finishOnboarding } = useSession();
  const [phase, setPhase] = useState<'welcome' | 'tour'>('welcome');
  const [step, setStep] = useState(0);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string>();
  const [cardHeight, setCardHeight] = useState(210);
  const stepRef = useRef(0);
  const phaseRef = useRef<'welcome' | 'tour'>('welcome');

  const current = steps[step];
  const hole = phase === 'tour' && current.target ? targets[current.target] : undefined;
  const pad = 6;
  const spot = hole
    ? { x: hole.x - pad, y: hole.y - pad, width: hole.width + pad * 2, height: hole.height + pad * 2 }
    : null;
  const maxCardTop = window.height - insets.bottom - cardHeight - 12;
  const cardTop = !spot
    ? Math.max(insets.top + 12, maxCardTop)
    : current.place === 'above'
      ? Math.max(insets.top + 8, spot.y - cardHeight - 16)
      : Math.min(spot.y + spot.height + 16, maxCardTop);
  const pointerTop = current.place === 'above' ? cardTop + cardHeight - 8 : cardTop - 8;

  const show = useCallback(
    (href: string) => {
      if (pathname === href) return;
      if (isTab(href)) {
        goToTab(href);
        return;
      }
      if (isTab(pathname)) router.push(href as Href);
      else router.replace(href as Href);
    },
    [goToTab, pathname],
  );

  const move = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(steps.length - 1, next));
      stepRef.current = clamped;
      phaseRef.current = 'tour';
      setPhase('tour');
      setStep(clamped);
      setError(undefined);
      show(steps[clamped].href);
    },
    [show],
  );

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phaseRef.current === 'welcome') return true;
      if (stepRef.current === 0) {
        phaseRef.current = 'welcome';
        setPhase('welcome');
        return true;
      }
      move(stepRef.current - 1);
      return true;
    });
    return () => subscription.remove();
  }, [move]);

  const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    setError(undefined);
    try {
      await finishOnboarding();
      goToTab('/');
    } catch (reason) {
      console.warn(reason);
      setError('Could not finish the tour. Try again.');
      setFinishing(false);
    }
  };

  const ready = pathname === current.href;
  const last = step === steps.length - 1;

  if (phase === 'welcome') {
    return (
      <View style={styles.overlay} accessibilityViewIsModal>
        <Welcome onStart={() => move(0)} onSkip={finish} busy={finishing} />
      </View>
    );
  }

  return (
    <View style={styles.overlay} accessibilityViewIsModal>
      {spot ? (
        <>
          <View style={[styles.scrim, { top: 0, left: 0, right: 0, height: Math.max(spot.y, 0) }]} />
          <View style={[styles.scrim, { top: spot.y, left: 0, width: Math.max(spot.x, 0), height: spot.height }]} />
          <View style={[styles.scrim, { top: spot.y, left: spot.x + spot.width, right: 0, height: spot.height }]} />
          <View style={[styles.scrim, { top: spot.y + spot.height, left: 0, right: 0, bottom: 0 }]} />
          <View pointerEvents="none" style={[styles.ring, { top: spot.y, left: spot.x, width: spot.width, height: spot.height }]} />
          <View style={[styles.blocker, { top: spot.y, left: spot.x, width: spot.width, height: spot.height }]} />
        </>
      ) : (
        <View style={[styles.scrim, StyleSheet.absoluteFill]} />
      )}

      <View pointerEvents="none" style={[styles.pointer, { top: pointerTop, left: 24 + current.pointer }]} />
      <View onLayout={(event) => setCardHeight(Math.round(event.nativeEvent.layout.height))} style={[styles.card, { top: cardTop }]}>
        <View style={styles.cardHeader}>
          <Text style={styles.kicker}>{current.kicker}</Text>
          <Progress index={step} />
        </View>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.body}>{current.body}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={[styles.actions, current.skip === null && styles.actionsEnd]}>
          {current.skip ? (
            <Pressable style={styles.skipButton} onPress={finishing ? undefined : finish} accessibilityRole="button">
              <Text style={styles.skipLabel}>{finishing ? 'Skipping…' : current.skip}</Text>
            </Pressable>
          ) : null}
          <Pressable
            style={[styles.nextButton, (!ready || finishing) && styles.nextBusy]}
            disabled={!ready || finishing}
            onPress={!ready || finishing ? undefined : last ? finish : () => move(step + 1)}
            accessibilityRole="button"
          >
            <Text style={styles.nextLabel}>{finishing && last ? 'Please wait…' : current.next}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 30,
    elevation: 30,
  },
  welcome: {
    flex: 1,
    backgroundColor: colors.paper,
    paddingHorizontal: 28,
    gap: 14,
  },
  eyebrow: { gap: 10 },
  eyebrowLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    letterSpacing: 2.1,
    color: colors.bark,
  },
  eyebrowRule: { height: 1, backgroundColor: '#cdbe9d' },
  welcomeTitle: {
    fontFamily: fonts.display,
    fontSize: 49,
    lineHeight: 53,
    color: rust,
  },
  welcomeSub: {
    fontFamily: fonts.body,
    fontSize: 21,
    lineHeight: 29,
    color: ink,
  },
  collage: { height: 340, marginTop: 8 },
  print: {
    position: 'absolute',
    width: 172,
    gap: 8,
    padding: 9,
    borderRadius: 10,
    backgroundColor: colors.cream,
    boxShadow: '0px 7px 16px 0px rgba(59, 36, 15, 0.15)',
  },
  printLeft: { left: 0, top: 8, transform: [{ rotate: '-8deg' }] },
  printRight: { right: 0, top: 78, transform: [{ rotate: '9deg' }] },
  printPhoto: { width: 154, height: 168, borderRadius: 5 },
  printCaption: { fontFamily: fonts.body, fontSize: 10, color: mute },
  ornaments: { position: 'absolute', right: 8, top: 18, width: 57, height: 17 },
  trailDot: { position: 'absolute', backgroundColor: spotlight },
  welcomeActions: { marginTop: 'auto', gap: 11 },
  welcomeBody: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: ink },
  welcomeButton: {
    height: 52,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: rust,
  },
  welcomeButtonLabel: { fontFamily: fonts.body, fontSize: 15, color: ivory },
  welcomeSkip: { height: 40, alignItems: 'center', justifyContent: 'center' },
  welcomeSkipLabel: { fontFamily: fonts.body, fontSize: 15, color: mute },
  scrim: { position: 'absolute', backgroundColor: scrim },
  ring: { position: 'absolute', borderWidth: 2, borderColor: spotlight },
  blocker: { position: 'absolute' },
  pointer: {
    position: 'absolute',
    width: 14,
    height: 14,
    backgroundColor: ivory,
    transform: [{ rotate: '45deg' }],
  },
  card: {
    position: 'absolute',
    left: 24,
    right: 24,
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: cardLine,
    backgroundColor: ivory,
    boxShadow: '0px 6px 18px 0px rgba(33, 20, 10, 0.24)',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { fontFamily: fonts.body, fontSize: 11, letterSpacing: 1, color: rust },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  progressActive: { width: 13, height: 5, borderRadius: 3, backgroundColor: rust },
  progressDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: cardLine },
  title: { fontFamily: fonts.display, fontSize: 26, lineHeight: 31, color: ink },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: ink },
  error: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.bark },
  actions: { height: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actionsEnd: { justifyContent: 'flex-end' },
  skipButton: { width: 88, height: 42, alignItems: 'center', justifyContent: 'center' },
  skipLabel: { fontFamily: fonts.body, fontSize: 14, color: mute },
  nextButton: {
    minWidth: 153,
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: rust,
  },
  nextBusy: { opacity: 0.7 },
  nextLabel: { fontFamily: fonts.body, fontSize: 14, color: ivory },
});
