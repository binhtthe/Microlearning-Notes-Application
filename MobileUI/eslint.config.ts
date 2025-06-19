// https://docs.expo.dev/guides/using-eslint/
import { defineConfig } from 'eslint/config';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const expoConfig = require('eslint-config-expo/flat');

export default defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
]);
