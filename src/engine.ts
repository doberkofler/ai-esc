import fs from 'node:fs';
import path from 'node:path';
import {addDays, format, parseISO, isBefore} from 'date-fns';
import chalk from 'chalk';
import Table from 'cli-table3';
import {getResolvedCityData, loadAirports, filterAirportsInRadius} from './geo.ts';
import {SearchPluginManager} from './plugin-manager.ts';
import {LufthansaPlugin} from './plugins/index.ts';
import type {AFKConfig, FlightSearchResult, Airport, SearchAttempt} from './types.ts';
import {log, logInfo, logSuccess, logWarning, logError, startSpinner, stopSpinner} from './logger.ts';
import {Reporter} from './reporter.ts';

function setupPluginManager(opts: AFKConfig): SearchPluginManager {
	const pluginManager = new SearchPluginManager();
	const requestedEngines = opts.engine ? opts.engine.split(',').map((s) => s.trim().toLowerCase()) : [];

	if (requestedEngines.length > 0) {
		for (const eng of requestedEngines) {
			if (eng === 'lufthansa' || eng === 'lh') {
				pluginManager.register(new LufthansaPlugin());
			} else {
				logWarning(`Unknown or unsupported engine: ${eng}`);
			}
		}
	} else {
		// Default to Lufthansa if no engine specified (or --plugins flag used)
		pluginManager.register(new LufthansaPlugin());
	}

	if (pluginManager.getPluginNames().length === 0) {
		throw new Error('No valid engines selected.');
	}

	return pluginManager;
}

async function runSearchForDates(
	pluginManager: SearchPluginManager,
	origin: Airport,
	destination: Airport,
	dates: {dep: string; ret: string},
	opts: AFKConfig,
	screenshotsDir: string,
): Promise<{results: FlightSearchResult[]; attempts: SearchAttempt[]}> {
	const allResults: FlightSearchResult[] = [];
	const attempts: SearchAttempt[] = [];
	const plugins = pluginManager.getPlugins().filter((p) => p.isValidForOrigin(origin));

	for (const plugin of plugins) {
		const label = `${chalk.bold(origin.code)} ➜ ${chalk.bold(destination.code)} | ${dates.dep} (${plugin.name})`;
		const screenshotName = `screenshot_${plugin.name}_${origin.code}_${destination.code}_${dates.dep}.png`.toLowerCase();
		const screenshotPath = path.join(screenshotsDir, screenshotName);

		const currentAttempt: SearchAttempt = {
			engine: plugin.name,
			origin: origin.code,
			destination: destination.code,
			departDate: dates.dep,
			returnDate: dates.ret,
			status: 'no-data',
			results: [],
			logs: [],
			screenshot: screenshotPath,
		};

		startSpinner(`Searching ${label}...`);

		try {
			const results = await plugin.searchFlights({
				origin,
				destination,
				departDate: dates.dep,
				returnDate: dates.ret,
				tripType: opts.tripType ?? 'round-trip',
				show: opts.show ?? false,
				screenshotPath,
			});

			currentAttempt.results = results;

			if (results.length > 0) {
				currentAttempt.status = 'success';
				const cheapest = results.sort((a, b) => a.price - b.price)[0];
				if (cheapest) {
					stopSpinner(chalk.green('✔'));
					const priceLabel = `${cheapest.currency}${cheapest.price}`;
					logSuccess(`${label} ➜ ${chalk.bold(priceLabel)}`);
				} else {
					stopSpinner(chalk.green('✔'));
				}
				allResults.push(...results);
			} else {
				stopSpinner(chalk.yellow('⚠'));
				currentAttempt.status = 'no-data';
			}
		} catch (error: unknown) {
			currentAttempt.status = 'error';
			const msg = error instanceof Error ? error.message : 'Unknown error';
			currentAttempt.error = msg;
			stopSpinner(chalk.red('✖'));
			logError(`${label} ➜ Error: ${msg}`);
		}

		attempts.push(currentAttempt);

		const delay = plugin.getCurrentDelay();
		if (delay > 0) {
			await new Promise((resolve) => setTimeout(resolve, delay));
		}
	}
	return {results: allResults, attempts};
}

async function processSearches(
	pluginManager: SearchPluginManager,
	origins: Airport[],
	destinations: Airport[],
	datePairs: {dep: string; ret: string}[],
	opts: AFKConfig,
): Promise<{allResults: FlightSearchResult[]; attempts: SearchAttempt[]}> {
	const allResults: FlightSearchResult[] = [];
	const attempts: SearchAttempt[] = [];
	const screenshotsDir = path.resolve(process.cwd(), 'reports', 'screenshots');

	if (!fs.existsSync(screenshotsDir)) {
		fs.mkdirSync(screenshotsDir, {recursive: true});
	}

	for (const origin of origins) {
		for (const destination of destinations) {
			if (origin.code === destination.code) continue;

			for (const dates of datePairs) {
				const {results, attempts: searchAttempts} = await runSearchForDates(pluginManager, origin, destination, dates, opts, screenshotsDir);
				allResults.push(...results);
				attempts.push(...searchAttempts);
			}
		}
	}
	return {allResults, attempts};
}

export async function runEngine(opts: AFKConfig): Promise<void> {
	const windowStart = typeof opts.start === 'string' ? parseISO(opts.start) : opts.start;
	let windowEnd: Date;
	if (opts.end) {
		windowEnd = typeof opts.end === 'string' ? parseISO(opts.end) : opts.end;
	} else {
		windowEnd = windowStart;
	}

	if (!opts.from) throw new Error('--from airport/city is required.');
	if (!opts.to) throw new Error('--to airport/city is required.');

	const allAirports = await loadAirports(opts.iataOnly ?? true);

	// Resolve Origins
	let origins: Airport[] = [];
	const fromUpper = opts.from.toUpperCase();
	const fromAirport = allAirports.find((a) => a.code === fromUpper);
	if (fromAirport) {
		origins = [fromAirport];
	} else {
		const fromCityData = await getResolvedCityData(opts.from);
		origins = filterAirportsInRadius(allAirports, fromCityData.lat, fromCityData.lon, opts.radius);
	}
	if (origins.length === 0) throw new Error(`No origins found for: ${opts.from}`);

	// Resolve Destinations
	let destinations: Airport[] = [];
	const toUpper = opts.to.toUpperCase();
	const toAirport = allAirports.find((a) => a.code === toUpper);
	if (toAirport) {
		destinations = [toAirport];
	} else {
		const toCityData = await getResolvedCityData(opts.to);
		destinations = filterAirportsInRadius(allAirports, toCityData.lat, toCityData.lon, opts.radius);
	}
	if (destinations.length === 0) throw new Error(`No destinations found for: ${opts.to}`);

	logInfo(`Route: ${chalk.cyan.bold(origins.map((o) => o.code).join(','))} ➜ ${chalk.cyan.bold(destinations.map((d) => d.code).join(','))}`);

	const duration = typeof opts.duration === 'number' && !Number.isNaN(opts.duration) ? opts.duration : 3;

	const datePairs: {dep: string; ret: string}[] = [];
	let current = windowStart;
	while (isBefore(current, windowEnd) || current.getTime() === windowEnd.getTime()) {
		datePairs.push({
			dep: format(current, 'yyyy-MM-dd'),
			ret: format(addDays(current, duration), 'yyyy-MM-dd'),
		});
		current = addDays(current, 1);
	}

	const pluginManager = setupPluginManager(opts);
	await pluginManager.init(opts.show);

	try {
		logInfo(`Engines: ${chalk.magenta(pluginManager.getPluginNames().join(', '))}\n`);

		const {allResults, attempts} = await processSearches(pluginManager, origins, destinations, datePairs, opts);

		// Generate HTML Report
		const reporter = new Reporter();
		const reportPath = reporter.generateReport(attempts);
		const reportUrl = `file://${reportPath}`;
		logInfo(`\n${chalk.green('📊 Report generated:')} ${chalk.underline(reportUrl)}`);

		// Session Summary Table
		const summaryTable = new Table({
			head: [chalk.white('Metric'), chalk.white('Value')],
			colWidths: [30, 20],
			style: {head: [], border: []},
		});

		const totalSuccesses = attempts.filter((a) => a.status === 'success').length;
		const totalNoData = attempts.filter((a) => a.status === 'no-data').length;
		const totalFailures = attempts.filter((a) => a.status === 'error').length;

		summaryTable.push(
			['Total Results Found', chalk.green.bold(allResults.length)],
			['Successful Routes', totalSuccesses],
			['No Results Found', chalk.yellow(totalNoData)],
			['Failures', chalk.red(totalFailures)],
			['Route Success Rate', `${((totalSuccesses / (attempts.length || 1)) * 100).toFixed(1)}%`],
		);

		log('\n' + chalk.bold('📊 SESSION SUMMARY'));
		log(summaryTable.toString());

		if (allResults.length > 0) {
			const resultsTable = new Table({
				head: [chalk.white('Airline'), chalk.white('Origin'), chalk.white('Dest'), chalk.white('Date'), chalk.white('Price')],
				colWidths: [15, 10, 15, 15, 12],
				style: {head: [], border: []},
			});

			const cheapest = allResults.sort((a, b) => a.price - b.price).slice(0, 10);
			for (const r of cheapest) {
				resultsTable.push([r.airline, r.airport, r.destination, r.departDate, chalk.green.bold(`${r.currency}${r.price}`)]);
			}

			log('\n' + chalk.bold('🏆 TOP 10 CHEAPEST DEALS'));
			log(resultsTable.toString());
		}

		if (opts.show) {
			logInfo(`\n${chalk.blue('ℹ')} Browser(s) open for interaction. Close all windows or press Ctrl+C to exit...`);
			await pluginManager.waitForExit();
		}
	} finally {
		await pluginManager.destroy();
	}
}
