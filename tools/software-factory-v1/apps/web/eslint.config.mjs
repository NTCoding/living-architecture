import jsxA11y from 'eslint-plugin-jsx-a11y'
import react from 'eslint-plugin-react'
import baseConfig from '../../../../eslint.config.mjs'

export default [
  ...baseConfig,
  {
    files: ['**/*.tsx'],
    plugins: {
      react,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      'react/no-array-index-key': 'error',
      'jsx-a11y/prefer-tag-over-role': 'error',
      'jsx-a11y/anchor-is-valid': 'error',
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'variable',
          format: ['camelCase', 'UPPER_CASE'],
        },
        {
          selector: 'variable',
          modifiers: ['const'],
          format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
          filter: {
            regex: '^[A-Z]',
            match: true,
          },
        },
        {
          selector: 'function',
          format: ['camelCase', 'PascalCase'],
        },
        {
          selector: 'parameter',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'typeLike',
          format: ['PascalCase'],
        },
        {
          selector: 'enumMember',
          format: ['PascalCase'],
        },
        {
          selector: 'objectLiteralProperty',
          format: null,
        },
      ],
    },
  },
  {
    files: ['src/features/**/*.ts', 'src/features/**/*.tsx'],
    ignores: ['**/*.spec.ts', '**/*.spec.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'Literal[value=/^#[0-9a-fA-F]{3,8}$|#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\\b|\\b(?:rgb|rgba|hsl|hsla)\\s*\\(/i]',
          message:
            'Anti-drift: raw hex/rgb/hsl colour literals are forbidden in src/features/. Use Living CAD design tokens via tokens.css or primitives.',
        },
        {
          selector:
            'TemplateElement[value.raw=/#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\\b|\\b(?:rgb|rgba|hsl|hsla)\\s*\\(/i]',
          message:
            'Anti-drift: raw hex/rgb/hsl colour literals are forbidden in src/features/. Use Living CAD design tokens.',
        },
        {
          selector:
            'Literal[value=/@keyframes|\\banimation\\s*:|\\banimate-/i], TemplateElement[value.raw=/@keyframes|\\banimation\\s*:|\\banimate-/i]',
          message:
            'Anti-drift: hand-written animations are forbidden in src/features/. Motion only means a job is running, so it lives in the design system tokens and primitives.',
        },
        {
          selector:
            'Literal[value=/rounded-\\[/i], TemplateElement[value.raw=/rounded-\\[/i]',
          message:
            'Anti-drift: arbitrary border-radius overrides are forbidden in src/features/. Use uniform 5px technical radius tokens.',
        },
      ],
    },
  },
  {
    files: ['**/*.spec.ts', '**/*.spec.tsx', 'src/test/**/*'],
    rules: {
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-empty-function': 'off',
      'max-lines': ['error', 730],
    },
  },
]
