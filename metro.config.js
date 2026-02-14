const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Enable package exports so @google/genai resolves its web implementation
config.resolver.unstable_enablePackageExports = true;

// Tell Metro to use the "browser" condition when resolving exports,
// which maps @google/genai to its web WebSocket implementation.
config.resolver.unstable_conditionNames = ['browser', 'require', 'import'];

// Ensure .mjs files are resolved
if (!config.resolver.sourceExts.includes('mjs')) {
  config.resolver.sourceExts.push('mjs');
}

// Allow .tflite model files to be bundled as assets
if (!config.resolver.assetExts.includes('tflite')) {
  config.resolver.assetExts.push('tflite');
}

module.exports = config;
