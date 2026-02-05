import {Command} from 'commander';
import {format, nextFriday, startOfDay} from 'date-fns';
import {runEngine} from './engine.ts';
import type {AFKConfig} from './types.ts';
import {logError, logInfo, setDebug} from './logger.ts';
import {updateAirports} from './geo.ts';

const program = new Command();
const defaultStartStr = format(nextFriday(startOfDay(new Date())), 'yyyy-MM-dd');

program
	.name('afk')
	.option('-f, --from <string>', 'Source Airport/City')
	.option('-t, --to <string>', 'Destination Airport/City')
	.option('-r, --radius <number>', 'Radius in KM for city resolution', Number.parseFloat, 100)
	.option('-s, --start <string>', 'Window Start (YYYY-MM-DD)', defaultStartStr)
	.option('-e, --end <string>', 'Window End (YYYY-MM-DD)')
	.option('-d, --duration <number>', 'Stay Duration (Days)', Number.parseInt, 3)
	.option('--show', 'Show browser window (non-headless mode)', false)
	.option('--debug', 'Enable debug logging', false)
	.option('--iata-only', 'Only use airports with IATA codes (commercial airports)', true)
	.option('--plugins', 'Deprecated: Plugin engine is now the default', false)
	.option('--engine <string>', 'Specify search engines (comma-separated: lufthansa)', 'lufthansa')
	.option('--update-airports', 'Refresh the local airport database', false)
	.action(async (opts: AFKConfig) => {
		try {
			if (opts.debug) {
				setDebug(true);
				logInfo('Debug mode enabled');
			}

			if (opts.updateAirports) {
				logInfo('Updating local airport database...');
				await updateAirports();
				logInfo('Airport database updated successfully.');
				if (!opts.from || !opts.to) return;
			}

			if (!opts.from) {
				logError('[!] Error: Source location is required. Use -f or --from.');
				process.exit(1);
			}

			if (!opts.to) {
				logError('[!] Error: Destination location is required. Use -t or --to.');
				process.exit(1);
			}

			await runEngine(opts);
		} catch (error: unknown) {
			const msg = error instanceof Error ? error.message : 'Unknown fatal error';
			logError(`[!] Error: ${msg}`);
			process.exit(1);
		}
	});

program.parse(process.argv);
