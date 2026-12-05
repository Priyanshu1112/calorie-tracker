import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import prettier from 'eslint-config-prettier';

export default tseslint.config(
  {
    ignores: [
      'dist',
      'src/types/db.ts',
      'src/vendor/**',
      'public/mediapipe/**',
      'legacy',
      '.claude/worktrees',
      'fix_db.js',
      'supabase/functions/!(_shared)',
      'supabase/functions/_shared/supabase.ts',
      'supabase/functions/_shared/http.ts',
      'node_modules',
      '.worktrees/**',
    ],
  },
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': 'error',
    },
  },
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },
  prettier,
);
