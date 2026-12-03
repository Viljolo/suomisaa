# Maestro flows

The YAML in `e2e/maestro/` covers the four screens, horizontal swipes, the 8 h → 24 h toggle, a 9-day accordion row, favorites search, the radar scrubber and play/pause, and warnings (empty state or an expandable card).

Build the native app with fixtures when the phone has no route to the backend:

```bash
cd app
EXPO_PUBLIC_USE_FIXTURES=1 npx expo run:android
```

Then, with an emulator or device:

```bash
maestro test e2e/maestro
```

## Android CI emulator

`.github/workflows/checks.yml` has an `android-maestro` job. Trigger it with `workflow_dispatch` after the debug APK is installed on the runner emulator (`api-level` 34).

## Firebase Test Lab

Ville has an iPhone and no Android handset. Build the fixture APK and run the same Maestro YAML on a Test Lab virtual device (or the GitHub emulator job above):

```bash
cd app
npx eas-cli build -p android --profile preview
```

The preview profile sets `EXPO_PUBLIC_USE_FIXTURES=1`, so the flows do not need the Hetzner API. Upload that APK to a Medium Phone, API 34 virtual device and execute `maestro test e2e/maestro` there. The flows are ordinary Maestro YAML (`appId: com.leaplaboratory.suomisaa`), which both the CI emulator and Test Lab can host.

## iPhone

A development build or TestFlight build is required once MapLibre native code is included. Expo Go does not contain `@maplibre/maplibre-react-native`.

```bash
cd app
npx eas-cli build -p ios --profile development
npx eas-cli build -p ios --profile production
npx eas-cli submit -p ios --profile production
```

Set `EXPO_PUBLIC_API_BASE` to the public HTTPS origin in front of `hermano` before the production build.
