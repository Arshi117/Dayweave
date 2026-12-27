// Lint gate for `npm run check` (DW-016). Correctness rules only; formatting
// belongs to Prettier.
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

const NO_TAURI = 'Only src/tauri/ calls Tauri; ask through src/shared/bridge.ts.'

export default tseslint.config(
  {
    ignores: [
      'out/**',
      'dist/**',
      'release/**',
      'build/**',
      'marketing/dist/**',
      'node_modules/**',
      'docs/**',
      '.claude/**',
      'prototype/**',
      'src-tauri/target/**',
      'src-tauri/gen/**',
      'src-tauri/page/**'
    ]
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.node } },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true }
      ],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'prefer-const': ['error', { ignoreReadBeforeAssign: true }],
      // Provider JSON is parsed loosely today; typing it is tracked in docs/validation.md.
      '@typescript-eslint/no-explicit-any': 'off'
    }
  },
  {
    files: ['src/renderer/**/*.{ts,tsx}', 'src/tauri/**/*.ts', 'marketing/**/*.js'],
    languageOptions: { globals: { ...globals.browser } }
  },
  {
    // Functions in here run inside a page.
    files: ['scripts/design/*.mjs', 'scripts/verify-design.mjs'],
    languageOptions: { globals: { ...globals.browser } }
  },
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error' }
  },
  {
    // ADR 0008 A-21: the page and the rules know the app only through src/shared/bridge.ts.
    files: ['src/renderer/**/*.{ts,tsx}', 'src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: [{ group: ['@tauri-apps/*', '**/tauri/*'], message: NO_TAURI }] }],
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression > Literal[value=/^@tauri-apps|\\u002ftauri\\u002f/]', message: NO_TAURI },
        { selector: 'Identifier[name=/^__TAURI/]', message: NO_TAURI },
        { selector: 'MemberExpression > Literal[value=/^__TAURI/]', message: NO_TAURI }
      ]
    }
  },
  {
    // AGENTS.md: the main process logs only through the redacting logger.
    files: ['src/main/**/*.ts'],
    ignores: ['src/main/logger.ts'],
    rules: { 'no-console': 'error' }
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { sourceType: 'commonjs' },
    rules: { '@typescript-eslint/no-require-imports': 'off', 'no-redeclare': ['error', { builtinGlobals: false }] }
  }
)
