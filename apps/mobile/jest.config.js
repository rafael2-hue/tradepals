// SPT-274 — Jest baseline. Uses jest-expo preset which configures
// Babel transforms for TypeScript + React Native modules out of the
// box. transformIgnorePatterns is the standard incantation for letting
// Expo / RN / navigation packages through the transformer.
//
// IMPORTANT: this list MUST stay broader than the default RN one —
// expo-modules-core ships raw TypeScript in src/ which Jest can't parse
// without going through Babel. Adding it (and a few sibling expo-*
// packages that do the same) keeps tests green when those packages
// get transitively imported by any source under test.
module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|expo(nent)?|expo-modules-core|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)/)',
  ],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
  // Match files following standard convention: *.test.ts / *.test.tsx
  // alongside the source they test (so a test file lives next to its
  // module — no separate __tests__ directory).
  testMatch: ['**/?(*.)+(spec|test).[jt]s?(x)'],
};
