# LadFit

> Coding agents should begin with [`AI_CONTEXT.md`](AI_CONTEXT.md), then read `docs/business-rules.md` and `ai/development-workflow.md`.

LadFit is an offline-first Expo/React Native workout-template, timer, logbook, and sharing application for functional-fitness ladder workouts.

## Project Structure

```
my-expo-app
├── src
│   ├── components          # Reusable UI components
│   │   └── ExampleComponent.tsx
│   ├── screens             # Application screens
│   │   └── HomeScreen.tsx
│   ├── navigation          # Navigation setup
│   │   └── AppNavigator.tsx
│   ├── types               # TypeScript types and interfaces
│   │   └── index.ts
│   └── App.tsx             # Main application entry point
├── app.json                # Expo configuration
├── package.json            # npm configuration
├── tsconfig.json           # TypeScript configuration
└── README.md               # Project documentation
```

## Update your Android phone from Windows

The local workflow builds **LadFit Local** (`com.ladfit.app.local`) and
installs it directly over Wi-Fi. You can close the terminal, turn off wireless
debugging, and use the app offline. Expo libraries are bundled in the APK.
Expo Go and the cloud APK each have separate storage from LadFit Local.

### Pair once on Android 11 or newer

1. Connect the PC and phone to the same Wi-Fi. In Android **Settings**, tap
   **Build number** seven times to enable Developer options if needed.
2. Open **Developer options → Wireless debugging**, turn it on, then tap
   **Pair device with pairing code**. Keep the dialog open.
3. In a terminal at the project root, run `npm run phone:pair`. Enter the
   **IP address and port** from the pairing dialog together, then enter the
   six-digit pairing code at the ADB prompt.

### Install or update

With wireless debugging enabled, run this from the project directory:

```powershell
npm run phone
```

ADB usually reconnects automatically. If it does not, use the IP address
and **connection port on the main Wireless debugging screen**. The pairing
port is different. For example, replace the address below with your own:

```powershell
npm run phone -- 192.168.1.25:37123
```

The command selects the phone's CPU architecture, builds the release APK,
installs it with `adb install -r` and launches LadFit Local. Approve any
install prompt on the phone. To target one of multiple devices, pass its
ADB serial after `--`. An authorized USB connection works too.

Use `npm run phone:build` without a connected device to create an ARM64 APK at
`D:\LadFit\app\android\app\build\outputs\apk\release\app-release.apk`.
Keep `%USERPROFILE%\.android\ladfit-local.jks` backed up privately. It uses
the Android debug signing defaults for personal installs only. Replacing it
prevents in-place updates. Uninstalling the app clears its data.

### Local tools

This PC has a dedicated `D:\LadFit` directory. On another Windows machine,
use Node.js 22.13 or newer, place JDK 21 in `jdk` and the Android SDK in
`sdk` under that directory, or set `LADFIT_HOME` to another dedicated short
path. Install platform-tools, Android platform 37.0, build-tools 36.0.0 and 37.0.0,
NDK 27.1.12297006 and CMake 3.22.1 and 3.30.5. The script sets the tool
paths for each build. Initial builds and dependency changes need internet
access for npm and Gradle downloads.

Edit the repository, not the generated `app` directory under `LADFIT_HOME`.
The command mirrors `src` and `assets` there and copies the app entry point
and configuration. Update the copy list in `scripts/phone.cjs` if you add
other top-level source directories.

## Optional Android cloud build

The standalone APK includes the app code and assets. After installation, open
LadFit from the Android launcher even when the computer is off or the phone
is offline. Expo Go keeps its own storage, so its workouts and history do
not transfer automatically.

1. On a fresh checkout, use Node.js 22.13 or newer and run `npm ci`. If needed,
   run `npx eas-cli@latest login` with an account that can build
   [@vallentin-dev/ladfit-app](https://expo.dev/accounts/vallentin-dev/projects/ladfit-app).
2. Run `npm run build:apk` from the project root. This uploads the working
   project to EAS Build. Reuse the existing Android keystore. If this is the
   first build and there is no previous key, let EAS generate one.
3. When the build finishes, scan the install QR code with the phone's camera
   or open the link from the [build list](https://expo.dev/accounts/vallentin-dev/projects/ladfit-app/builds)
   in the phone's browser. Download the APK, allow installation from that
   browser if Android prompts, and tap **Install**.
4. Open **LadFit** from the launcher. To check offline use, save a test
   template, close the app, enable airplane mode and reopen it.

For each update, rerun `npm run build:apk` and install the new APK over the
existing app. The preview profile increments the Android version code on EAS.
Keep the package ID `com.ladfit.app` and the same signing key. Choose **Update**
to preserve local data. Uninstalling clears that data. If moving to a local
Gradle build, retrieve the signing key with `npx eas-cli@latest credentials -p android`
and keep it and its passwords outside the repository.

## Live development with Expo Go

Use an [Expo Go build for SDK 58](https://expo.dev/go?sdkVersion=58&platform=android&device=true).
Run `npm start -- --go --clear` and scan the development QR code in Expo Go
on the same network as your computer.

## Validation

```
npx expo install --check
npx expo-doctor
npm run typecheck
npm test -- --ci
```

## Project Goals

- Implement a clean and maintainable folder structure.
- Utilize TypeScript for type safety and better development experience.
- Set up navigation using React Navigation.
- Create reusable components for UI consistency.
- Provide a template for CRUD functionality in the HomeScreen.

## License

This project is licensed under the MIT License.
