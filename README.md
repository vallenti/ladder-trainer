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

## Getting Started

To get started with this project, follow these steps:

Use Node.js 22.13 or newer and an Expo Go build that supports SDK 58. The
project targets Expo SDK 58 / React Native 0.88. Check
[Expo Go downloads](https://expo.dev/go?sdkVersion=58&platform=android&device=true)
if the version installed on your phone reports an SDK mismatch.

1. **Clone the repository:**
   ```
   git clone <repository-url>
   cd my-expo-app
   ```

2. **Install dependencies:**
   ```
   npm ci
   ```

3. **Run the application:**
   ```
   npm start -- --go --clear
   ```

   Open the QR code in Expo Go on your phone, with the phone and computer on
   the same network. Restart Metro with this command after upgrading to clear
   cached bundles from the previous SDK.

4. **Validate the project:**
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
