import {defineConfig} from 'vitest/config';

export default defineConfig({
	test: {
		globals: true,
		environment: 'node',
		include: ['tests/**/*.test.ts'],
		coverage: {
			provider: 'v8',
			reporter: ['text', 'json', 'html'],
			thresholds: {
				lines: 75,
				functions: 75,
				statements: 75,
			},
			exclude: [
				'node_modules/**',
				'dist/**',
				'tests/**',
				'**/*.d.ts',
				'src/cli.ts', // Usually hard to test without heavy mocking of commander/process
				'src/plugins/**', // Integration plugins using Playwright
			],
		},
	},
});
