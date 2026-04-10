const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Ensure .mjs files are resolved (needed for @google/genai)
if (!config.resolver.sourceExts.includes('mjs')) {
  config.resolver.sourceExts.push('mjs');
}

// Bundle PDF files as assets (for certificate templates)
if (!config.resolver.assetExts.includes('pdf')) {
  config.resolver.assetExts.push('pdf');
}

// Enable package exports so @google/genai resolves correctly
config.resolver.unstable_enablePackageExports = true;
// Add 'browser' condition so @google/genai resolves to its web build
// (which uses the browser WebSocket API — React Native provides this natively)
config.resolver.unstable_conditionNames = ['browser', 'import', 'require'];

module.exports = config;
