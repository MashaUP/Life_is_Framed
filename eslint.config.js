import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import ts from 'typescript-eslint';

export default ts.config(
  { ignores: ['node_modules', 'www', 'dist', 'android', 'public'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname } },
    rules: {
      'no-undef': 'off', // per i file TypeScript ci pensa il controllo dei tipi
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: { attributes: false } }],
      '@typescript-eslint/no-non-null-assertion': 'off',
      eqeqeq: 'error',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': hooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
  { files: ['tests/**/*.ts'], rules: { '@typescript-eslint/no-floating-promises': 'off' } },
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: {
      globals: {
        process: 'readonly', console: 'readonly', URL: 'readonly', fetch: 'readonly', Buffer: 'readonly',
        setTimeout: 'readonly', AbortSignal: 'readonly',
        // service worker
        self: 'readonly', File: 'readonly', caches: 'readonly', clients: 'readonly', indexedDB: 'readonly', Response: 'readonly', Request: 'readonly', location: 'readonly',
      },
    },
    rules: { 'no-undef': 'error' },
  },
  { files: ['server/**/*.js'], languageOptions: { globals: { crypto: 'readonly', TextEncoder: 'readonly', clearTimeout: 'readonly' } } },
  // Pezzi di questi script girano nella pagina, attraverso page.evaluate
  { files: ['scripts/**/*.mjs'], languageOptions: { globals: { document: 'readonly', Image: 'readonly' } } },
);
