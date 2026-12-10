# Breadcrumbs

A mobile app for logging the little stops in your day - food, coffee, walks - and
sharing them with friends. Built with Expo (React Native) + Expo Router, backed
by Firebase (Firestore + Cloud Storage).

## What's where

- src/app                - Expo Router routes. Each file is a one-line re-export of its
                           view, because Expo Router requires routes to live here.
- src/models             - data and logic with no UI: app types (types.ts), the Firebase
                           data-access layer (api/), photo, upload, calendar and
                           auto-crumb services, and remaining sample data (mockData.ts)
- src/viewModels         - hooks and contexts that load and hold state for the views:
                           data hooks by feature (users, friends, crumbs, places,
                           settings), SessionContext, ConnectionsContext, useAsync
- src/views              - one *View.tsx per screen
- src/views/components   - shared components; ui/ holds the design-system pieces
- src/views/theme.ts     - colors, fonts, spacing

## Prerequisites

Expo SDK 58 needs Node.js ^22.13.0 || ^24.3.0 || ^26.0.0 || >=27.0.0.
Check with:

~~~bash
node -v
~~~

## Setup (first time on a new machine)

~~~bash
npm install
npx expo install --fix   # align package versions with SDK 58
cp .env.example .env     # then set EXPO_PUBLIC_FIREBASE_API_KEY in .env
~~~

Then build and install the development app below before starting Expo. Use
`npx expo start --dev-client` to open the project in that build, not Expo Go.

The full app cannot run in Expo Go. It uses `expo-maps`, which needs a native
development build, and automatic crumbs use background location, which Expo Go
does not support. See "Build and test on a phone" below. ([Expo Maps](https://docs.expo.dev/versions/v58.0.0/sdk/maps/), [Expo Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/))

A note on warnings: npm may print an "install-scripts ... not covered by
allowScripts" warning for @firebase/util and protobufjs. Both postinstall scripts
are optional for this app (the Firebase config is loaded from env rather than baked
at install time), so the warning is safe to ignore.

## Build and test on a phone

The app renders maps with `expo-maps` (Apple Maps on iOS, Google Maps on Android)
and creates automatic crumbs with background location. Both require a native
development build for this app; Expo Go is not enough. Foreground location is
available in Expo Go, but background location is not. See the [Expo development
build guide](https://docs.expo.dev/develop/development-builds/introduction/).

### 1. Environment variables

Create .env from .env.example and fill in three keys:

~~~bash
EXPO_PUBLIC_FIREBASE_API_KEY=...        # Firebase web API key
EXPO_PUBLIC_GOOGLE_PLACES_API_KEY=...   # Google Places API (New)
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=...     # Google Maps SDK for Android (optional on iOS)
~~~

.env is gitignored. The Firebase key comes from Firebase Console -> Project
settings -> Your apps -> Web app. The Google keys come from Google Cloud Console
-> APIs & Services -> Credentials (enable "Places API (New)" and "Maps SDK for
Android").

### 2. Build and install the development app

Use a physical phone to test background location. The first command builds and
installs the native app; after that, JavaScript changes can be loaded from the
development server without rebuilding.

#### iPhone

Requires a Mac with Xcode 26.x (Swift 6.2), macOS Sequoia 15.6 or later, and a
connected, unlocked iPhone. Trust the Mac on the phone if prompted, and configure
signing in Xcode if asked.

Before building, follow Apple's guide to [enable Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device) and [connect a device to Xcode](https://help.apple.com/xcode/mac/current/en.lproj/dev96a12fb84.html).

~~~bash
brew install cocoapods        # only if pod is missing
npx expo run:ios --device      # choose the connected iPhone when prompted
~~~

expo-maps needs iOS 18.0+.

#### Android phone

Requires JDK 17+, the Android SDK, and USB debugging enabled on the phone. Connect
the unlocked phone by USB and accept its debugging prompt (the NDK is auto-installed
on first build).

~~~bash
# JDK 17 (Homebrew)
brew install openjdk@17
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

# tell Gradle where the Android SDK lives
echo "sdk.dir=$ANDROID_HOME" > android/local.properties

npx expo run:android --device # choose the connected phone when prompted
~~~

The first build is slow (it compiles every native module); later builds are fast.

### 3. Connect the installed app to the development server

Start Metro in development-client mode:

~~~bash
npx expo start --dev-client
~~~

Keep the phone and computer on the same Wi-Fi network. Scan the terminal's QR
code with the phone camera (iPhone) or a QR scanner (Android); open it in the
installed Breadcrumbs development app. If the phone cannot reach the computer
over Wi-Fi, start with `npx expo start --dev-client --tunnel` instead.

### 4. Test automatic crumbs

1. Open Breadcrumbs on the phone, sign in, and allow precise location access. When
   prompted, grant background access (**Always** on iOS, **Allow all the time** on
   Android). Keep Location Services enabled.
2. Open **Settings → automatic private crumbs**, turn on **create crumbs from long
   stays**, and select **5 min** for **time at a place**. Avoid any excluded zones.
3. Leave the phone with the app in the background at one place for at least five
   minutes. Then move more than 120 meters away. The app creates the private crumb
   after it detects that departure, not while you are still at the location.
4. Wait for the next background location update, then check your crumbs for the
   new private entry. Updates can be delayed by the phone's operating system, so
   allow extra time beyond the five-minute stay threshold. Do not force-quit the
   app during the test.

The app ignores location fixes with accuracy worse than 65 meters. To test automatic
photo matching too, grant photo-library access and take a photo during the stay; a
matching photo must be within 250 meters of the recorded location.

### If the map won't draw tiles (blank/gray map)

Google Maps on Android runs through Google Play Services, not your app's APK.
If the map mounts but never draws tiles, logcat shows:

~~~text
W Google Maps Android API: maps_core feature is module is not recognized;
   Google Play Services may need to be updated. Requesting a module install will fail.
~~~

That means the emulator's Google Play Services is out of date. Fix it by:

1. Opening Play Store -> profile avatar -> Settings -> About -> "Update Play
   Store" and letting Google Play Services update (or just leave the emulator
   online a few minutes; GMS self-updates in the background).
2. If that doesn't take, update the emulator image: Android Studio -> SDK
   Manager -> SDK Platforms -> install the latest "Google Play ... System Image",
   then AVD Manager -> Cold Boot Now.
3. `adb shell pm clear com.google.android.gms` forces GMS to re-initialize
   (you'll sign back into Google on the emulator afterward).

Also confirm the Google Cloud key has "Maps SDK for Android" enabled - it is a
separate toggle from "Places API (New)" (search works without it, maps do not).

## Data-access API

The data layer lives in src/models/api. It exposes typed functions that read and write
Firestore, with an injectable permission policy. See src/models/api/README.md for the
full Firestore schema and permission rules.

Available namespaces and functions (from createApi({ store })):

- users        - get, update, search
- friends      - list, status, request, accept, unfriend, block, unblock,
                 incoming, outgoing, highlights
- crumbs       - day, daysForMonth, recentPhotos, weeks, create, list
- places       - saved, save, remove
- gallery      - sections, albums
- photos       - add
- preferences  - get, update
- accounts     - list

Every call takes an Actor (who is asking) so access control is enforced in one
place. Sign-in is Firebase Auth (email/password); the app derives the Actor from
the signed-in user automatically.

~~~ts
import { createApi } from '@/models/api';
import { firestoreStore } from '@/models/api/firestore-store';

const api = createApi({ store: firestoreStore });
const profile = await api.users.get({ userId: 'alicia' }, 'alicia');
~~~

## Design decisions

- **Private by default.** A new crumb is "Only me" unless you pick "Friends".
  Auto-crumbs (logged in the background from location) are always private. Sharing
  an existing crumb asks for confirmation first; making it private again does not.
- **A day is shared stop by stop.** Friends see a day if at least one of its stops is
  shared, but only the shared stops. Private stops from the same day stay hidden.
- **Profiles of people you aren't friends with** show only the picture, name, username
  and bio, with a lock note: "Become friends with {name} to view their crumbs." The
  calendar, stats and saved spots appear only after the request is accepted.
- **The friend button shows what you can do next.** It is red when you can act
  ("Friend", "Accept") and white with a check once you have ("Requested", "Friends").
  Unfriending asks for confirmation.
- **Tabs switch instantly.** Tapping a bottom-nav tab replaces the screen with no
  slide animation and no back history, so the back gesture doesn't cycle through tabs.
- **Pull to refresh on every screen.** Screens also reload when you come back to them,
  so data changed on another screen (or by a friend) shows up without restarting.
- **Keyboard-aware layout.** Footer buttons (for example Cancel / Use on Choose
  location) stay just above the keyboard, and the bottom nav hides while typing.
- **Place search works like a map app.** Typing shows a dropdown of live Google Places
  results; picking one fills the location and closes the keyboard.
- **Photo editing happens on the phone.** Pinch to zoom, drag to crop, and rotate in
  90° steps. The edited image is saved as a new file before upload, so the original
  is never changed.
- **Destructive actions stand out.** "Delete account" is a filled red button, apart
  from the outlined "Sign out".
- **Look and feel.** Warm paper/cream palette with one orange-red accent
  (`colors.crumb`), Gloock for display text, and shared components in
  `src/views/components/ui` so every screen uses the same buttons, pills, fields and
  cards.

## Tech decisions

- **Expo SDK 58 + Expo Router.** File-based routes in `src/app`. Route files are
  one-line re-exports of a view so screens can live in `src/views`.
- **Model / ViewModel / View folders**, matching the course labs:
  - `models`: data and logic with no UI (types, Firebase API, calendar, photo and
    upload services).
  - `viewModels`: hooks and contexts that load data and hold state.
  - `views`: screens and components that only render.

  Logic that decides what a screen shows (for example `viewModels/friendProfile.ts`)
  lives in a viewModel so it can be unit tested without rendering.
- **Continuous Native Generation.** There are no `ios/` or `android/` folders in git;
  native config lives in `app.json` and config plugins. Any change to native packages
  or permissions needs a new development build:

  ~~~bash
  npx eas-cli@latest build --profile development --platform ios
  ~~~

  An old build is missing new native modules and Info.plist keys. For example, the
  auto-crumb toggle fails until the build includes the NSLocation permission strings.
- **Firebase.** Firebase Auth (email/password) for sign-in, Firestore for data, Cloud
  Storage for photos.
- **One data-access layer with permissions in one place.** Every call to
  `createApi({ store })` takes an Actor (the signed-in user) and checks a
  `PermissionPolicy`. The `DataStore` interface has two implementations: Firestore for
  the app and an in-memory store for tests, so the same logic is tested without a
  network.
- **Loading data.** `useAsync` handles loading, errors and reloading when a screen
  comes back into focus. A small refresh registry (`viewModels/refresh.ts`) lets
  pull-to-refresh reload everything a screen shows.
- **Maps.** `expo-maps`: Apple Maps on iOS, Google Maps on Android. Native only, so
  the app does not run in Expo Go. Place search uses Google Places API (New).
- **Photos.** `expo-image-picker` to choose, `expo-image-manipulator` to crop and
  rotate, `expo-image` to display. Gestures use `react-native-gesture-handler` (v3
  hooks) with `react-native-reanimated` so pinch and drag run smoothly on the UI
  thread.
- **Auto-crumbs.** `expo-location` background updates plus `expo-task-manager`. A crumb
  is created after you stay in one place, and it is always private.

## Tests

Unit tests run against an in-memory store (no Firebase, no network):

~~~bash
npm test
~~~

Opt-in integration tests hit the real Firebase project and are skipped by
default:

~~~bash
npm run test:integration
~~~

Static checks:

~~~bash
npx tsc --noEmit   # typecheck
npx expo lint      # lint
~~~

`npm run test:integration` runs through `scripts/test-integration.js`, which sets
`RUN_FIREBASE_INTEGRATION=1` itself, so it works the same on Windows, macOS and Linux.

Tests live in a `__tests__` folder next to the code they test:

- `src/models/api/__tests__`: the data-access API and permission rules
  (users, friends, crumbs, places, gallery, preferences, accounts), including what a
  non-friend can and can't load.
- `src/models/__tests__`: calendar helpers (month grids, date parsing) and the photo
  crop/rotate math. The native image manipulator is mocked.
- `src/viewModels/__tests__`:
  - screen logic, such as the friend button and the lock note on profiles you aren't
    friends with
  - the screen-to-screen handoffs (chosen location, pending photos) and the
    pull-to-refresh registry
  - the viewModel actions (friend requests, crumb create/share/edit/delete, saved
    places, preferences), run against the in-memory store in place of Firebase

### Testing issues and gaps

Overall, the tests run about 18% of the code's lines (`npx jest --coverage`). Nearly
all of the uncovered lines are screens. By area:

| Area | Lines covered |
|---|---|
| `models/api` core (`index.ts`, `permissions.ts`) | about 90% and 100% |
| `models/api` overall (includes Firebase files) | about 73% |
| `viewModels` | about 15% (all non-hook functions are tested; the data hooks are not) |
| Other `models` | about 14% (`calendar.ts` and `photo-edit.ts` fully; upload, photo URLs and auto-crumbs not) |
| `views` and `app` routes | 0% |

Known issues:

- **No screen or component tests.** Rendering screens in tests needs
  `@testing-library/react-native`, which isn't installed yet. That library is also
  what's needed to test the data hooks (`useAsync`, `useFriendProfile`, and so on).
  Until then, UI changes are checked with typecheck, lint, and by hand on a
  development build.
- **Firebase code only runs in integration tests.** `firestore-store.ts`, `auth.ts`,
  `firebase.ts`, photo download URLs and uploads are skipped by default and need
  real credentials.
- **Permissions are enforced in the app, not on the server.** The permission tests
  cover the app's own checks. The repo has `storage.rules` but no Firestore rules
  file, so the same rules aren't enforced on the database side.
- **Native features need a device.** Maps, background location, the photo picker and
  gestures can't run under Jest and are tested by hand on a development build.

## Firebase Storage rules

Deploy the rules in [`storage.rules`](./storage.rules) to Firebase Console →
Storage → Rules for the `breadcrumbs-bc286` bucket. They allow signed-in users
to read photos used by shared crumbs and profiles, and allow each user to
upload image files only into their own `photos/{uid}/` folder (up to 20 MB).
