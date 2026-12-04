// Expo's default Metro config handles the monorepo. The one addition: packages that must
// exist once at runtime (React, navigation, query cache, native modules) always resolve from
// this app, even when a shared package's install linked its own copy.
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

const singletons = [
  'react',
  'react-dom',
  'react-native',
  'react-native-web',
  'expo',
  'expo-router',
  'expo-modules-core',
  '@tanstack/react-query',
  'zustand',
  'react-native-safe-area-context',
  'react-native-screens',
  'react-native-svg',
  'lucide-react-native',
];
const fromApp = path.join(__dirname, 'package.json');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isSingleton = singletons.some((s) => moduleName === s || moduleName.startsWith(`${s}/`));
  return context.resolveRequest(
    isSingleton ? { ...context, originModulePath: fromApp } : context,
    moduleName,
    platform,
  );
};

module.exports = config;
