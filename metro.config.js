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
config.resolver.unstable_conditionNames = ['browser', 'require', 'import'];

// Exclude @babel/runtime from package exports resolution — its "exports" field
// maps "import" conditions to ESM helpers (helpers/esm/) which break Metro's
// CommonJS interop (_interopRequireDefault becomes an Object instead of a function)
const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith('@babel/runtime')) {
    return context.resolveRequest(
      { ...context, unstable_enablePackageExports: false },
      moduleName,
      platform,
    );
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
