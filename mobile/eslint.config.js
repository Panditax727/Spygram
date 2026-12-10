// ESLint flat config (ESLint 9+) usando la configuración oficial de Expo.
const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', 'node_modules/*', 'scripts/*', '**/*.generated.ts'],
  },
  {
    rules: {
      // Los efectos de carga de datos on-mount llaman setState tras un await
      // (no de forma síncrona), por lo que no provocan la cascada de renders
      // que esta regla previene. Es un falso positivo para ese patrón.
      'react-hooks/set-state-in-effect': 'off',
    },
  },
];
