import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import boundaries from 'eslint-plugin-boundaries';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/.next/**',
      '**/dist/**',
      '**/.turbo/**',
      '**/coverage/**',
      'packages/db/src/generated/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      boundaries,
    },
    settings: {
      'boundaries/elements': [
        {
          type: 'module-public',
          pattern: 'packages/modules/src/*/index.ts',
          capture: ['moduleName'],
        },
        {
          type: 'module-internal',
          pattern: 'packages/modules/src/*/*.ts',
          capture: ['moduleName'],
        },
        {
          type: 'module-root',
          pattern: 'packages/modules/src/index.ts',
        },
        {
          type: 'app',
          pattern: 'apps/*',
          capture: ['appName'],
        },
        {
          type: 'pkg',
          pattern: 'packages/!(modules)/**',
          capture: ['pkgName'],
        },
      ],
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      'boundaries/element-types': [
        'error',
        {
          default: 'allow',
          rules: [
            {
              from: ['module-internal', 'module-public'],
              disallow: [
                ['module-internal', { moduleName: '!${from.moduleName}' }],
              ],
              message:
                'Domain modules may only import another module through its public index.ts interface, never internal files or repositories.',
            },
            {
              from: ['app'],
              disallow: ['module-internal'],
              message:
                'Apps must import domain modules via @shopwave/modules public interfaces, never internal module files.',
            },
          ],
        },
      ],
    },
  },
);
