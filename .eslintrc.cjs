'use strict'

module.exports = {
  root: true,
  env: {
    es2022: true,
    node: true,
  },
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
  ignorePatterns: [
    '**/dist/**',
    '**/node_modules/**',
    'playwright-report/**',
    'test-results/**',
    '**/.e2e-data/**',
  ],
  overrides: [
    {
      files: ['*.ts', '*.vue'],
      parser: 'vue-eslint-parser',
      parserOptions: {
        parser: '@typescript-eslint/parser',
        extraFileExtensions: ['.vue'],
      },
      plugins: ['@typescript-eslint'],
      extends: ['plugin:@typescript-eslint/recommended', 'plugin:vue/vue3-recommended'],
      rules: {
        '@typescript-eslint/no-explicit-any': 'error',
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
        '@typescript-eslint/explicit-module-boundary-types': 'off',
        'vue/multi-word-component-names': 'off',
        // 纯格式化类规则关闭（未引入 Prettier，避免噪音）
        'vue/max-attributes-per-line': 'off',
        'vue/singleline-html-element-content-newline': 'off',
        'vue/html-self-closing': 'off',
        'vue/html-indent': 'off',
        'vue/first-attribute-linebreak': 'off',
        'vue/html-closing-bracket-newline': 'off',
        'vue/attributes-order': 'off',
        'vue/attribute-hyphenation': 'off',
        'vue/multiline-html-element-content-newline': 'off',
      },
    },
    {
      files: ['frontend/**/*.ts', 'frontend/**/*.vue', 'e2e/**/*.ts', 'playwright.config.ts'],
      env: {
        browser: true,
      },
    },
  ],
}
