const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// Merge with Expo's defaults rather than overwriting — `expo doctor` flags
// a bare assignment as a config drift.
config.watchFolders = Array.from(
  new Set([...(config.watchFolders ?? []), monorepoRoot]),
);

config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];

// On web, force React/react-dom to resolve from monorepo root to avoid
// duplicate React instances (the "Invalid hook call" crash). On native,
// resolve locally so the React version matches what Expo Go's runtime ships.
const FORCED_TO_ROOT = new Set([
  'react',
  'react-dom',
  'scheduler',
]);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const pkg = moduleName.startsWith('@')
    ? moduleName.split('/').slice(0, 2).join('/')
    : moduleName.split('/')[0];

  if (platform === 'web' && FORCED_TO_ROOT.has(pkg)) {
    const rootPath = path.resolve(monorepoRoot, 'node_modules', moduleName);
    return { filePath: require.resolve(rootPath), type: 'sourceFile' };
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
