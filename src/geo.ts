import axios from 'axios';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {existsSync} from 'node:fs';
import type {Airport} from './types.ts';

const DATA_SOURCE = 'https://raw.githubusercontent.com/mwgg/Airports/master/airports.json';
const DATA_DIR = join(process.cwd(), 'data');
const LOCAL_DATA_PATH = join(DATA_DIR, 'airports.json');

type NominatimResult = {
	lat: string;
	lon: string;
	display_name: string;
};

type AirportData = {
	icao: string;
	iata: string | undefined;
	name: string;
	city: string;
	country: string;
	elevation: number;
	lat: string;
	lon: string;
	tz: string;
};

export async function getResolvedCityData(city: string) {
	const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}&format=json&limit=1`;
	const res = await axios.get<NominatimResult[]>(url, {headers: {'User-Agent': 'AFK-Flight-Tool/1.0'}});

	if (res.data.length === 0) throw new Error(`City '${city}' not found.`);

	const match = res.data[0]!;
	return {
		lat: Number.parseFloat(match.lat),
		lon: Number.parseFloat(match.lon),
		displayName: match.display_name,
	};
}

export async function updateAirports(): Promise<void> {
	if (!existsSync(DATA_DIR)) {
		await mkdir(DATA_DIR, {recursive: true});
	}
	const {data} = await axios.get<Record<string, AirportData>>(DATA_SOURCE);
	await writeFile(LOCAL_DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export async function loadAirports(iataOnly = true): Promise<Airport[]> {
	let data: Record<string, AirportData>;

	if (existsSync(LOCAL_DATA_PATH)) {
		const content = await readFile(LOCAL_DATA_PATH, 'utf8');
		data = JSON.parse(content) as Record<string, AirportData>;
	} else {
		const res = await axios.get<Record<string, AirportData>>(DATA_SOURCE);
		data = res.data;
		// Proactively save for next time
		await updateAirports();
	}

	return Object.entries(data)
		.map(([icaoCode, details]: [string, AirportData]) => {
			// Prioritize IATA (3 chars) for Google Flights stability
			const code = details.iata?.length === 3 ? details.iata : icaoCode;
			const hasIATA = details.iata?.length === 3;
			return {
				code,
				name: details.name,
				city: details.city,
				country: details.country,
				lat: Number.parseFloat(details.lat),
				lon: Number.parseFloat(details.lon),
				hasIATA,
			};
		})
		.filter((ap) => {
			// Apply IATA filter if enabled (only commercial airports with IATA codes)
			if (iataOnly && !ap.hasIATA) return false;
			// Filter: Commercial airports usually have IATA codes or are 4-char ICAO
			return ap.code.length >= 3 && ap.code.length <= 4;
		});
}

export function filterAirportsInRadius(allAirports: Airport[], lat: number, lon: number, radiusKm: number): Airport[] {
	const R = 6371;
	const airportsWithDistance = allAirports.map((ap) => {
		const dLat = ((ap.lat - lat) * Math.PI) / 180;
		const dLon = ((ap.lon - lon) * Math.PI) / 180;
		const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat * Math.PI) / 180) * Math.cos((ap.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
		const distance = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
		return {...ap, distance};
	});

	return airportsWithDistance.filter((ap) => ap.distance <= radiusKm).sort((a, b) => a.distance - b.distance);
}
