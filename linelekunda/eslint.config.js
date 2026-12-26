const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', '.expo/*', 'src/api/schema.ts'] },
  { rules: { 'import/no-unresolved': 'off' } }, // TypeScript checks imports, including the @/ alias
]);
