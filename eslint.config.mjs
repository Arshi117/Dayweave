// Lint gate for `npm run check` (DW-016). Correctness rules only; formatting
// belongs to Prettier.
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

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
      'src-tauri/gen/**'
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
    files: ['src/renderer/**/*.{ts,tsx}', 'marketing/**/*.js', 'src-tauri/trial/**/*.js'],
    languageOptions: { globals: { ...globals.browser } }
  },
  {
    files: ['src/renderer/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error' }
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
