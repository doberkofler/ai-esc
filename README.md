# ESC - Flight Scraper CLI

**Easy, Simple, Cheap flights** - A TypeScript CLI tool for finding affordable flights with minimal input parameters.

## The Problem

Traditional flight search tools require you to specify exact departure airports and dates. This is frustrating when:
- You're flexible about which nearby airport to depart from
- You have a date range rather than fixed dates
- You want to see all combinations at once

## The Solution

ESC simplifies flight searching to just **4 core parameters**:

1. **Target City** - Where you want to go (e.g., "Barcelona", "Tokyo")
2. **Airport Radius** - How far you'll travel to an airport (in kilometers)
3. **Date Range** - When you want to travel (start date, optional end date)
4. **Trip Duration** - How many days you want to stay

The tool automatically:
- Finds all commercial airports within your radius
- Generates all departure date combinations in your range
- Scrapes flight prices using a unified plugin architecture (Google Flights, Lufthansa, etc.)
- Presents a simple list of options with prices

## Technical Implementation

### Architecture

```
┌─────────────┐
│   CLI       │ Commander.js - Parse user input
└──────┬──────┘
       │
┌──────▼──────┐
│   Engine    │ Orchestration - Generate airport/date combinations
└──────┬──────┘
       │
┌──────▼──────┐
│   Plugin    │ Orchestrates search engines (Google, Lufthansa, etc.)
│   Manager   │
└──────┬──────┘
       │
   ┌───┴───┬────────┬────────┐
   │       │        │        │
┌──▼───┐ ┌─▼─────┐ ┌─▼─────┐ │
│ Geo  │ │Search │ │Search │ │
│Utils │ │Plugin1│ │Plugin2│ │
└──────┘ └───────┘ └───────┘ │
   │                         │
   ├─ OpenStreetMap API ─────┘
   ├─ GitHub Airports DB
   └─ Web Scraping (via Playwright)
```

### How It Works

1. **Geocoding**: Uses OpenStreetMap Nominatim API to resolve city name → coordinates
2. **Airport Discovery**: Fetches global airport database from GitHub, filters by Haversine distance formula
3. **Date Generation**: Creates all (departure, return) pairs based on range + duration
4. **Plugin Execution**: 
   - Uses a unified interface for all search engines
   - Supports Google Flights (aggregator) and specific airlines (direct)
   - Playwright browser automation with stealth plugin
   - Adaptive rate limiting and human simulation
5. **Results**: Real-time console output with ANSI colors and session summary

### Key Technologies

- **TypeScript** - Strict typing with ES2022 target
- **Playwright** - Headless browser automation (with `--show` flag for debugging)
- **Commander.js** - CLI argument parsing
- **date-fns** - Date manipulation
- **axios** - HTTP requests for APIs

## Installation

```bash
# Install dependencies
npm install

# Ensure Playwright browsers are installed
npx playwright install chromium
```

## Usage

### Basic Example

```bash
npm start -- -c "Barcelona"
```

### Using Specific Engines

```bash
# Use Lufthansa instead of Google Flights
node src/cli.ts -c "Frankfurt" --engine lufthansa

# Use multiple engines
node src/cli.ts -c "Munich" --engine google,lufthansa
```

### Full Example

```bash
node src/cli.ts -c "Tokyo" -r 150 -s 2026-03-15 -e 2026-03-20 -d 7 --show
```

### CLI Options

| Flag | Description | Default |
|------|-------------|---------|
| `-c, --city <string>` | **Required** - Target city name | - |
| `-r, --radius <number>` | Search radius in kilometers | `100` |
| `-s, --start <string>` | Window start date (YYYY-MM-DD) | Next Friday |
| `-e, --end <string>` | Window end date (YYYY-MM-DD) | Same as start |
| `-d, --duration <number>` | Stay duration in days | `3` |
| `--show` | Show browser window (non-headless) | `false` |
| `--engine <string>` | Specify engines (comma-separated: google, lufthansa) | `google` |
| `--plugins` | Enable all airline plugins | `false` |

## Development

### Scripts

```bash
# Run the CLI
npm start

# Type checking (strict mode)
npm run typecheck

# Format code (Prettier)
npm run format
```

### Project Structure

```
src/
├── plugins/        # Search engine implementations (Google, Lufthansa, etc.)
├── cli.ts          # Entry point - Commander.js CLI setup
├── engine.ts       # Business logic - Orchestration
├── plugin-manager.ts # Plugin orchestration
├── geo.ts          # Geolocation utilities
└── types.ts        # TypeScript type definitions
```

## License

ISC

## Contributing

See [BEHAVIOR.md](./BEHAVIOR.md) for AI coding agent rules and [AGENTS.md](./AGENTS.md) for detailed development guidelines.
