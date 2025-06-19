// Learn more https://docs.expo.io/guides/customizing-metro
import { getDefaultConfig } from 'expo/metro-config';

const config = getDefaultConfig(__dirname);

// Add this to fix react-native-reanimated build issues on Windows
if (config.resolver) {
  config.resolver.extraNodeModules = {
    'react-native-reanimated': __dirname + '/node_modules/react-native-reanimated',
  };
}

// Add this to handle the worklets properly
if (config.transformer) {
  config.transformer.getTransformOptions = async () => ({
    transform: {
      experimentalImportSupport: false,
      inlineRequires: true,
    },
  });
}

export default config;
