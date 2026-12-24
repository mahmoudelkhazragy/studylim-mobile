// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', 'scripts/*', 'node_modules/*'] },
  {
    rules: {
      // React Compiler advisories: kept visible as warnings, fixed screen by screen.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      // False positive on TypeScript enums re-exported by expo-notifications.
      'import/namespace': 'off',
    },
  },
]);
