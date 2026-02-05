import {LufthansaPlugin} from './index.ts';
import {addDays, format} from 'date-fns';
import type {FlightSearchOptions, Airport} from '../../types.ts';
import {setDebug} from '../../logger.ts';

async function runTest() {
	const args = process.argv.slice(2);
	const show = args.includes('--show');
	const debug = args.includes('--debug');

	if (debug) {
		setDebug(true);
	}

	const plugin = new LufthansaPlugin();
	console.log('Initializing Lufthansa plugin...');
	await plugin.init(show); // pass show parameter to init

	const today = new Date();
	const startDate = addDays(today, 7);
	const returnDate = addDays(startDate, 3);

	const origin: Airport = {
		code: 'VIE',
		city: 'Vienna',
		name: 'Vienna International Airport',
		country: 'Austria',
		lat: 48.1103,
		lon: 16.5697,
	};

	const destination: Airport = {
		code: 'MUC',
		city: 'Munich',
		name: 'Munich Airport',
		country: 'Germany',
		lat: 48.3537,
		lon: 11.775,
	};

	const options: FlightSearchOptions = {
		origin,
		destination,
		departDate: format(startDate, 'yyyy-MM-dd'),
		returnDate: format(returnDate, 'yyyy-MM-dd'),
		tripType: 'round-trip',
		show,
		debug,
	};

	console.log(`Searching flights: ${options.origin.code} -> ${options.destination.code}`);
	console.log(`Depart: ${options.departDate}, Return: ${options.returnDate}`);
	console.log(`Options: show=${show}, debug=${debug}`);

	try {
		const results = await plugin.searchFlights(options);
		console.log('Search complete!');

		if (results.length === 0) {
			console.log('No flights found.');
		} else {
			console.log(`Found ${results.length} results:`);
			results.forEach((r) => {
				console.log(`${r.airline} | ${r.departDate} - ${r.returnDate} | ${r.price} ${r.currency} | ${r.url}`);
			});
		}
	} catch (error) {
		console.error('Search failed:', error);
	} finally {
		console.log('Cleaning up...');
		await plugin.destroy();
	}
}

runTest().catch(console.error);
