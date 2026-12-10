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
  Animated,
  BackHandler,
  Easing,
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
import Svg, { Path } from 'react-native-svg';

type Rect = { x: number; y: number; width: number; height: number };

type TourStep = {
  id: string;
  href: string;
  title: string;
  body: string;
  kicker: string;
  skip: string | null;
  target: string;
  /** Where the coach card sits relative to the spotlight. */
  place: 'below' | 'above';
  /** Corner radius of the control being highlighted. */
  radius: number;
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
    id: 'tab-home',
    href: '/',
    target: 'tab-home',
    place: 'above',
    radius: 12,
    kicker: 'HOME',
    title: 'Home',
    body: 'Tap Home in the bar below. This is where your day starts.',
    skip: 'Skip tour',
  },
  {
    id: 'home-note',
    href: '/',
    target: 'home-note',
    place: 'below',
    radius: 28,
    kicker: 'HOME',
    title: 'Start here each day',
    body: 'Tap the highlighted “leave today’s crumb!” button.',
    skip: 'Skip tour',
  },
  {
    id: 'crumb-place',
    href: '/tour-crumb',
    target: 'tour-crumb-place',
    place: 'below',
    radius: 16,
    kicker: 'ADD A CRUMB',
    title: 'Add a location',
    body: 'Tap the place. A crumb starts with where you were, like a café or a park. Nothing in this practice crumb is saved.',
    skip: 'Skip tour',
  },
  {
    id: 'crumb-photo',
    href: '/tour-crumb',
    target: 'tour-crumb-photo',
    place: 'below',
    radius: 16,
    kicker: 'ADD A CRUMB',
    title: 'Add a photo',
    body: 'Tap the photo row. Add one picture of that little moment.',
    skip: 'Skip tour',
  },
  {
    id: 'crumb-note',
    href: '/tour-crumb',
    target: 'tour-crumb-note',
    place: 'above',
    radius: 16,
    kicker: 'ADD A CRUMB',
    title: 'Add a note',
    body: 'Tap the note. Write a line about what you want to remember.',
    skip: 'Skip tour',
  },
  {
    id: 'crumb-audience',
    href: '/tour-crumb',
    target: 'tour-crumb-audience',
    place: 'above',
    radius: 16,
    kicker: 'ADD A CRUMB',
    title: 'Choose who can see it',
    body: 'Tap the choices. Only me is the default. Friends shares only this stop.',
    skip: 'Skip tour',
  },
  {
    id: 'tab-map',
    href: '/tour-crumb',
    target: 'tab-map',
    place: 'above',
    radius: 12,
    kicker: 'MAP',
    title: 'Open the map',
    body: 'Tap Map in the bar below.',
    skip: 'Skip tour',
  },
  {
    id: 'map',
    href: '/map',
    target: 'tour-map',
    place: 'below',
    radius: 12,
    kicker: 'MAP',
    title: 'See where you’ve been',
    body: 'Tap the highlighted map. Private days stay off it.',
    skip: 'Skip tour',
  },
  {
    id: 'tab-people',
    href: '/map',
    target: 'tab-friends',
    place: 'above',
    radius: 12,
    kicker: 'PEOPLE',
    title: 'Friends',
    body: 'Tap People in the bar below to see friends’ recent highlights and recommendations.',
    skip: 'Skip tour',
  },
  {
    id: 'tab-profile',
    href: '/friends',
    target: 'tab-profile',
    place: 'above',
    radius: 12,
    kicker: 'PROFILE',
    title: 'Your profile',
    body: 'Tap Profile in the bar below. Your friends list lives here under the friends count.',
    skip: 'Skip tour',
  },
  {
    id: 'profile-avatar',
    href: '/profile',
    target: 'profile-avatar',
    place: 'below',
    radius: 58,
    kicker: 'PROFILE  /  OPTIONAL',
    title: 'Add a profile photo',
    body: 'Tap your photo.',
    skip: 'Skip setup',
  },
  {
    id: 'profile-photo',
    href: '/edit-profile',
    target: 'profile-photo',
    place: 'below',
    radius: 16,
    kicker: 'PROFILE  /  OPTIONAL',
    title: 'Change your photo',
    body: 'Tap the highlighted photo. You can add one later.',
    skip: 'Skip setup',
  },
  {
    id: 'privacy',
    href: '/visibility',
    target: 'tour-visibility',
    place: 'above',
    radius: 16,
    kicker: 'PRIVACY  /  OPTIONAL',
    title: 'Choose who can find you',
    body: 'Tap the highlighted choices to finish. This never changes who can see a private crumb.',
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
export function TourAnchor({
  id,
  children,
  style,
  persistent = false,
}: {
  id: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Keep measuring while other screens are open. Used for the tab bar. */
  persistent?: boolean;
}) {
  const api = use(TourApiContext);
  const { onboarding } = useSession();
  const hostRef = useRef<HostInstance | null>(null);

  const measure = useCallback(() => {
    if (onboarding !== 'needed') return;
    requestAnimationFrame(() => {
      hostRef.current?.measureInWindow((x, y, width, height) => {
        if (width < 1 || height < 1) return;
        api?.register(id, {
          x: Math.round(x),
          y: Math.round(y),
          width: Math.round(width),
          height: Math.round(height),
        });
      });
    });
  }, [api, id, onboarding]);

  useEffect(() => {
    if (!persistent || onboarding !== 'needed') return undefined;
    let cancelled = false;
    const timers = [0, 60, 180, 400, 800].map((delay) =>
      setTimeout(() => {
        if (!cancelled) measure();
      }, delay),
    );
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      api?.unregister(id);
    };
  }, [api, id, measure, onboarding, persistent]);

  useFocusEffect(
    useCallback(() => {
      if (persistent || onboarding !== 'needed') return undefined;
      let cancelled = false;
      const timers = [0, 60, 180, 400, 800].map((delay) =>
        setTimeout(() => {
          if (!cancelled) measure();
        }, delay),
      );
      return () => {
        cancelled = true;
        timers.forEach(clearTimeout);
        api?.unregister(id);
      };
    }, [api, id, measure, onboarding, persistent]),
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
        <View key={step.id} style={dot === index ? styles.progressActive : styles.progressDot} />
      ))}
    </View>
  );
}

function scrimPath(width: number, height: number, spot: Rect, radius: number) {
  const r = Math.max(0, Math.min(radius, spot.width / 2, spot.height / 2));
  const right = spot.x + spot.width;
  const bottom = spot.y + spot.height;
  return [
    `M0 0 H${width} V${height} H0 Z`,
    `M${spot.x + r} ${spot.y}`,
    `H${right - r}`,
    `A${r} ${r} 0 0 1 ${right} ${spot.y + r}`,
    `V${bottom - r}`,
    `A${r} ${r} 0 0 1 ${right - r} ${bottom}`,
    `H${spot.x + r}`,
    `A${r} ${r} 0 0 1 ${spot.x} ${bottom - r}`,
    `V${spot.y + r}`,
    `A${r} ${r} 0 0 1 ${spot.x + r} ${spot.y}`,
    'Z',
  ].join(' ');
}

function TapRing({ spot, radius }: { spot: Rect; radius: number }) {
  const [pulse] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 0] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulse,
        {
          top: spot.y,
          left: spot.x,
          width: spot.width,
          height: spot.height,
          borderRadius: radius,
          opacity,
          transform: [{ scale }],
        },
      ]}
    />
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
  const [cardHeight, setCardHeight] = useState(180);
  const [frame, setFrame] = useState({ x: 0, y: 0 });
  const [overlayBox, setOverlayBox] = useState({ width: 0, height: 0 });
  const stepRef = useRef(0);
  const phaseRef = useRef<'welcome' | 'tour'>('welcome');
  const overlayRef = useRef<HostInstance | null>(null);

  const measureFrame = useCallback(() => {
    overlayRef.current?.measureInWindow((x, y) => {
      const next = { x: Math.round(x), y: Math.round(y) };
      setFrame((current) => (current.x === next.x && current.y === next.y ? current : next));
    });
  }, []);

  const current = steps[step];
  const hole = phase === 'tour' && current.target ? targets[current.target] : undefined;
  const pad = 4;
  const tabHeight = 52 + Math.max(insets.bottom, 4);
  const spot = (() => {
    if (!hole) return null;
    const next = {
      x: hole.x - frame.x - pad,
      y: hole.y - frame.y - pad,
      width: hole.width + pad * 2,
      height: hole.height + pad * 2,
    };
    const maxBottom = window.height - frame.y - tabHeight;
    if (next.y < maxBottom && next.y + next.height > maxBottom) {
      next.height = Math.max(48, maxBottom - next.y);
    }
    return next;
  })();
  const maxCardTop = window.height - frame.y - insets.bottom - cardHeight - 12;
  const cardTop = !spot
    ? Math.max(insets.top + 12, maxCardTop)
    : current.place === 'above'
      ? Math.max(insets.top + 8, spot.y - cardHeight - 16)
      : Math.min(spot.y + spot.height + 16, maxCardTop);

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
    if (phase !== 'tour') return undefined;
    const frameId = requestAnimationFrame(measureFrame);
    return () => cancelAnimationFrame(frameId);
  }, [measureFrame, phase, step, targets]);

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
  const ringRadius = Math.max(current.radius, 12);

  const advance = () => {
    if (!ready || finishing || !spot) return;
    if (last) finish();
    else move(step + 1);
  };

  if (phase === 'welcome') {
    return (
      <View style={styles.overlay} accessibilityViewIsModal>
        <Welcome onStart={() => move(0)} onSkip={finish} busy={finishing} />
      </View>
    );
  }

  return (
    <View
      ref={overlayRef}
      onLayout={(event) => {
        measureFrame();
        const { width, height } = event.nativeEvent.layout;
        setOverlayBox((current) => (current.width === width && current.height === height ? current : { width, height }));
      }}
      style={styles.overlay}
      pointerEvents="box-none"
    >
      {spot && overlayBox.width > 0 ? (
        <Svg width={overlayBox.width} height={overlayBox.height} style={StyleSheet.absoluteFill} pointerEvents="auto">
          <Path d={scrimPath(overlayBox.width, overlayBox.height, spot, ringRadius)} fill={scrim} fillRule="evenodd" />
        </Svg>
      ) : null}
      {spot ? (
        <>
          <View pointerEvents="none" style={[styles.ring, { top: spot.y, left: spot.x, width: spot.width, height: spot.height, borderRadius: ringRadius }]} />
          <TapRing key={current.id} spot={spot} radius={ringRadius} />
          <Pressable
            style={[styles.hit, { top: spot.y, left: spot.x, width: spot.width, height: spot.height, borderRadius: ringRadius }]}
            disabled={!ready || finishing}
            onPress={advance}
            accessibilityRole="button"
            accessibilityLabel={last ? 'Finish the tour' : 'Continue the tour'}
          />
        </>
      ) : (
        <View style={[styles.scrim, StyleSheet.absoluteFill]} />
      )}

      <View onLayout={(event) => setCardHeight(Math.round(event.nativeEvent.layout.height))} style={[styles.card, { top: cardTop }]}>
        <View style={styles.cardHeader}>
          <Text style={styles.kicker}>{`${step + 1} of ${steps.length}  ·  ${current.kicker}`}</Text>
          <Progress index={step} />
        </View>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.body}>{current.body}</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {current.skip ? (
          <Pressable style={styles.skipButton} onPress={finishing ? undefined : finish} accessibilityRole="button">
            <Text style={styles.skipLabel}>{finishing ? 'Skipping…' : current.skip}</Text>
          </Pressable>
        ) : null}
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
  pulse: { position: 'absolute', borderWidth: 2, borderColor: spotlight },
  hit: { position: 'absolute' },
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
  skipButton: { alignSelf: 'flex-start', height: 32, justifyContent: 'center' },
  skipLabel: { fontFamily: fonts.body, fontSize: 14, color: mute },
});
