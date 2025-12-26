# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Remyx** is a React Native application (React 19.0.0, React Native 0.79.2) built with TypeScript. It uses React Navigation's bottom tab navigator for the main UI structure with three primary screens: Home, Medication, and Schedule.

## Development Commands

### Running the Application

**Start Metro bundler:**
```bash
npm start
```

**Run on Android:**
```bash
npm run android
```

**Run on iOS:**
```bash
# First time setup or after native dependency changes:
bundle install
bundle exec pod install

# Then run:
npm run ios
```

### Code Quality

**Linting:**
```bash
npm run lint
```

**Testing:**
```bash
npm test
```

## iOS-Specific Setup

iOS requires CocoaPods dependency management. The workflow is:

1. **First time only:** `bundle install` to install Ruby bundler and CocoaPods
2. **After any native dependency changes:** `bundle exec pod install` from project root
3. Changes to `package.json` dependencies that include native modules require re-running `bundle exec pod install`

Important iOS files:
- `ios/Podfile` - CocoaPods dependency specification
- `ios/Remyx.xcworkspace` - Open this in Xcode, NOT the .xcodeproj file

## Architecture

### Navigation Structure

The app uses `@react-navigation/bottom-tabs` with a single bottom tab navigator defined in `App.tsx`:

```
NavigationContainer
└── Tab.Navigator
    ├── Home (HomeScreen)
    ├── Medication (MedicationScreen)
    └── Schedule (ScheduleScreen)
```

Icons are from `@expo/vector-icons` (Ionicons) with focused/unfocused states.

### Screen Organization

Screens live in `screens/` directory:
- `screens/HomeScreen.tsx` - Home tab
- `screens/MedicationScreen.tsx` - Medication tracking tab
- `screens/ScheduleScreen.tsx` - Schedule management tab

All screens currently use functional components and are minimal implementations.

### TypeScript Configuration

TypeScript config extends `@react-native/typescript-config` - use React Native's official TypeScript settings. Type definitions come from:
- `@types/react` (19.0.0)
- `@types/react-test-renderer` (19.0.0)
- `@types/jest` (29.5.13)

### Testing

Tests live in `__tests__/` directory. Jest is configured via `jest.config.js` with React Native preset.

## Important Patterns

### Icon Type Safety

The app uses TypeScript string literal unions for icon names to ensure type safety:

```typescript
type IconName = 'home' | 'home-outline' | 'medkit' | 'medkit-outline' | 'calendar' | 'calendar-outline';
```

Follow this pattern when adding new icons to tab navigation.

### Navigation Typing

When extending navigation, define proper TypeScript types for route params and navigator props following React Navigation conventions.

## Dependencies

Key dependencies:
- **Navigation:** `@react-navigation/native`, `@react-navigation/bottom-tabs`
- **Icons:** `@expo/vector-icons`, `react-native-vector-icons`
- **Safe areas:** `react-native-safe-area-context`
- **Screens:** `react-native-screens`

## Node Version

Requires Node.js >= 18 (specified in `package.json` engines field).
