# Agent Guidelines for ESC Flight Scraper

This document provides coding standards and development guidelines for AI agents working on the ESC (Flight Scraper CLI) codebase.

## Project Overview

**Type**: TypeScript CLI application using Node.js ES Modules
**Purpose**: Flight price scraper that searches Google Flights and specific airlines from airports near a specified city
**Runtime**: Node.js with direct TypeScript execution (`node src/cli.ts`)
**Key Dependencies**: Commander.js, Playwright, date-fns, axios
**Bot Detection**: Uses playwright-extra with stealth plugin to evade detection

### Key Features

- **IATA-Only Airport Filtering** (default: enabled): Filters to commercial airports with IATA codes
- **Unified Plugin Architecture**: All search engines (Google Flights, Lufthansa, etc.) are implemented as plugins
- **Enhanced Stealth Techniques**: Randomized user agents, locales, timezones, and browser fingerprints
- **Adaptive Rate Limiting**: Exponential backoff on bot detection with jitter
- **Multiple Date Window Support**: Query flight prices across date ranges with configurable durations

## Build, Lint, and Test Commands

### Node.js Execution
**Important**: This environment uses a Node.js version (v22+) that supports executing TypeScript files natively. You do **not** need `tsx` or `ts-node`.
- Use `node file.ts` directly.
- Ensure all imports include `.ts` extensions.

### Verification Workflow (MANDATORY)

Every time you modify the codebase, you must follow these steps before considering the task complete:

1.  **CI Check**: Run `npm run ci`. This command performs type checking, linting, formatting checks, and executes all tests. **It must pass without errors.**
2.  **Visual Verification**: Run `npm run example` to verify that the console output and UI remain functional, beautiful, and correctly formatted.
3.  **No Exceptions**: Do not skip these steps, even for "trivial" changes.

### Available Scripts

```bash
# Run the CLI directly (no build step required)
npm start

# Type checking (run before committing)
npm run typecheck

# Format code with Prettier
npm run format

# Run Linter
npm run lint

# Run CI script (typecheck, lint, format check, and tests)
npm run ci

# Run Vitest tests
npm test

# Run tests with coverage
npm run test:coverage
```

### Running the Application

```bash
# With required city parameter (Default: Google Flights)
node src/cli.ts -c "Tokyo"

# Specifying engines
node src/cli.ts -c "Frankfurt" --engine lufthansa
node src/cli.ts -c "Frankfurt" --engine google,lufthansa

# Using the --plugins shortcut (enables airline plugins)
node src/cli.ts -c "Frankfurt" --plugins

# With all options
node src/cli.ts -c "Barcelona" -r 150 -s 2026-03-15 -e 2026-03-20 -d 4 --show --engine google
```

### Type Checking

Always run `npm run typecheck` before committing changes. The project uses strict TypeScript:
- `strict: true` - All strict type-checking options enabled
- `noEmit: true` - Type checking only
- Target: ES2022

## Code Style Guidelines

### Formatting (Prettier Configuration)

```json
{
  "printWidth": 160,
  "useTabs": true,
  "singleQuote": true,
  "bracketSpacing": false,
  "endOfLine": "auto"
}
```

**Critical**: Always use TABS for indentation, never spaces.

### Import Style

Use ES Module imports with `.ts` extensions (Node16+ style):

```typescript
// ✅ Correct
import {runEngine} from './engine.ts';
import type {Airport, SearchPlugin} from './types.ts';
```

### TypeScript Conventions

- **Types**: Define in `src/types.ts`. Use `type` instead of `interface` for consistency.
- **Strictness**: Avoid `any`. Use `unknown` and narrow types.
- **Extensions**: Always include `.ts` in relative imports.

## Architecture Patterns

### Module Organization

```
src/
├── plugins/                # Search engine implementations
│   ├── index.ts            # Plugin registry and exports
│   ├── google-flights.ts   # Google Flights plugin
│   └── lufthansa.ts        # Lufthansa plugin
├── plugin-manager.ts       # Orchestrates search plugins
├── cli.ts                  # Entry point, argument parsing
├── engine.ts               # Unified orchestration engine
├── geo.ts                  # Geolocation utilities
├── logger.ts               # Terminal output utilities
└── types.ts                # Shared type definitions
```

### Plugin System

To add a new search engine:
1. Create `src/plugins/engine-name.ts` implementing `SearchPlugin`
2. Register it in `src/plugins/index.ts`
3. Update `runEngine` in `src/engine.ts` to recognize the new engine name if needed

### Resource Management

Always cleanup resources in `finally` blocks:

```typescript
try {
	await pluginManager.init(show);
	// operations
} finally {
	await pluginManager.destroy();
}
```

## Bot Detection & Stealth Techniques

- **Stealth Plugin**: Always use `puppeteer-extra-plugin-stealth`
- **User Agent Rotation**: Use realistic mobile and desktop UAs
- **Human Simulation**: Randomize mouse movements, scrolls, and wait times
- **Adaptive Delay**: Managed per-plugin via `recordSuccess()` and `recordFailure()`

## Known Issues & Findings

### Lufthansa Scraping Findings
- **Date Format**: Depends on locale/language (e.g., `DD.MM.YYYY` for German, `MM/DD/YYYY` for US English, `DD/MM/YYYY` for UK English).
- **Interstitials**: "Privacy Settings" page often appears after form submission.
- **Result URL**: Redirects to `shop.lufthansa.com/booking/availability/...`.
- **Bot Detection**: Aggressive "Access Denied" blocks if behavior is suspicious.
- **Wait Times**: Long spinner on search submission (30s+).

## Common Pitfalls

1. **Indentation**: Ensure no spaces are used for indentation (use tabs)
2. **Missing Extensions**: Forgetting `.ts` in imports causes runtime errors
3. **Type Leaks**: Passing `undefined` to non-optional properties (check `exactOptionalPropertyTypes` in `tsconfig.json`)
4. **Z-index/Visibility**: When scraping, ensure elements are visible before interaction or use `page.evaluate`
5. **Memory**: Large searches can leak if browser contexts aren't closed in `finally` blocks

## Pre-Commit Checklist

- [ ] Run `npm run ci` - **MANDATORY**: This runs typecheck, lint, format check, and tests.
- [ ] Run `npm run typecheck` - must pass
- [ ] Run `npm run format` - auto-fixes formatting
- [ ] Run `npm run lint` - must pass
- [ ] Verify all imports include `.ts` extensions
- [ ] Ensure all async resources are cleaned up in `finally` blocks
