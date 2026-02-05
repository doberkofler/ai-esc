import js from '@eslint/js';
import jsdoc from 'eslint-plugin-jsdoc';
import node from 'eslint-plugin-n';
import promise from 'eslint-plugin-promise';
import regexp from 'eslint-plugin-regexp';
import sonarjs from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import tseslint from 'typescript-eslint';

export default tseslint.config(
	js.configs.recommended,
	...tseslint.configs.strictTypeChecked,
	...tseslint.configs.stylisticTypeChecked,
	jsdoc.configs['flat/recommended-error'],
	regexp.configs['flat/recommended'],
	unicorn.configs['flat/recommended'],
	sonarjs.configs.recommended,
	promise.configs['flat/recommended'],
	node.configs['flat/recommended-module'],
	{
		languageOptions: {
			parserOptions: {
				projectService: true,
				tsconfigRootDir: import.meta.dirname,
			},
		},
	},
	{
		linterOptions: {
			reportUnusedDisableDirectives: 'warn',
			reportUnusedInlineConfigs: 'warn',
		},
	},
	{
		files: ['**/*.ts'],
		rules: {
			// TypeScript
			'@typescript-eslint/no-non-null-assertion': 'off', // Allow for array access with known bounds
			'@typescript-eslint/prefer-nullish-coalescing': 'error',
			'@typescript-eslint/consistent-type-definitions': ['error', 'type'],
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/no-floating-promises': 'error',
			'@typescript-eslint/no-misused-promises': [
				'error',
				{
					checksVoidReturn: false,
				},
			],
			'@typescript-eslint/no-unused-vars': [
				'error',
				{
					argsIgnorePattern: 'Reference|_',
					caughtErrorsIgnorePattern: 'Reference|_',
					varsIgnorePattern: 'Reference|_',
				},
			],
			'@typescript-eslint/restrict-template-expressions': [
				'error',
				{
					allowAny: false,
					allowBoolean: true,
					allowNullish: true,
					allowNumber: true,
				},
			],

			// JSDoc
			'jsdoc/no-types': 'error',
			'jsdoc/require-jsdoc': 'off',
			'jsdoc/require-param': 'off', // TypeScript provides parameter typing
			'jsdoc/require-param-description': 'off',
			'jsdoc/require-param-type': 'off',
			'jsdoc/require-returns': 'off',
			'jsdoc/require-returns-description': 'off',
			'jsdoc/require-returns-type': 'off',

			// Node (eslint-plugin-n)
			'n/no-missing-import': 'off', // Covered by TypeScript
			'n/no-process-exit': 'off', // Handled by unicorn/no-process-exit
			'n/no-unpublished-import': 'off', // Inconsistent with devDependencies
			'n/no-unsupported-features/node-builtins': 'off', // Allow experimental navigator features for anti-detection

			'no-console': 'error',

			// sonarjs
			'sonarjs/cognitive-complexity': ['error', 30], // Increased for complex scraping logic
			'sonarjs/pseudo-random': 'off', // Math.random() is acceptable for browser fingerprinting
			'sonarjs/no-misleading-array-reverse': 'off', // toSorted not widely supported yet

			// Unicorn
			'unicorn/import-style': 'off',
			'unicorn/no-null': 'off', // We use null for state per BEHAVIOR.md
			'unicorn/no-process-exit': 'off', // CLI apps need process.exit
			'unicorn/numeric-separators-style': 'off',
			'unicorn/prevent-abbreviations': 'off',
			'unicorn/switch-case-braces': 'off',
			'unicorn/no-array-sort': 'off', // toSorted not widely supported yet
		},
	},
	{
		ignores: ['node_modules/', 'coverage/'],
	},
);
