import {describe, it, expect, vi, beforeEach} from 'vitest';
import axios from 'axios';
import {getResolvedCityData, filterAirportsInRadius, loadAirports} from '../src/geo.ts';
import type {Airport} from '../src/types.ts';
import {SilentUI, setUI} from '../src/logger.ts';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';

vi.mock('axios');
vi.mock('node:fs');
vi.mock('node:fs/promises');
setUI(new SilentUI());

describe('geo.ts', () => {
	describe('getResolvedCityData', () => {
		it('should return coordinates for a city', async () => {
			const mockResponse = {
				data: [
					{
						lat: '40.8522',
						lon: '14.2681',
						display_name: 'Naples, Italy',
					},
				],
			};
			vi.mocked(axios.get).mockResolvedValueOnce(mockResponse);

			const result = await getResolvedCityData('Naples');
			expect(result).toEqual({
				lat: 40.8522,
				lon: 14.2681,
				displayName: 'Naples, Italy',
			});
			expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('q=Naples'), expect.any(Object));
		});

		it('should throw error if city not found', async () => {
			vi.mocked(axios.get).mockResolvedValueOnce({data: []});
			await expect(getResolvedCityData('NonExistentCity')).rejects.toThrow("City 'NonExistentCity' not found.");
		});
	});

	describe('filterAirportsInRadius', () => {
		const mockAirports: Airport[] = [
			{
				code: 'NAP',
				name: 'Naples International Airport',
				city: 'Naples',
				country: 'Italy',
				lat: 40.88,
				lon: 14.29,
				hasIATA: true,
			},
			{
				code: 'FCO',
				name: 'Fiumicino',
				city: 'Rome',
				country: 'Italy',
				lat: 41.8,
				lon: 12.23,
				hasIATA: true,
			},
		];

		it('should return airports within radius', () => {
			// Center near Naples
			const results = filterAirportsInRadius(mockAirports, 40.85, 14.26, 50);
			expect(results).toHaveLength(1);
			expect(results[0].code).toBe('NAP');
		});

		it('should return multiple airports if within radius', () => {
			// Large radius to include both
			const results = filterAirportsInRadius(mockAirports, 40.85, 14.26, 500);
			expect(results).toHaveLength(2);
			expect(results.map((r) => r.code)).toContain('NAP');
			expect(results.map((r) => r.code)).toContain('FCO');
		});

		it('should sort results by distance', () => {
			const results = filterAirportsInRadius(mockAirports, 40.85, 14.26, 500);
			expect(results[0].code).toBe('NAP'); // NAP is much closer to 40.85, 14.26
			expect(results[1].code).toBe('FCO');
		});
	});

	describe('loadAirports', () => {
		it('should load airports from API', async () => {
			vi.mocked(fs.existsSync).mockReturnValue(false);
			const mockData = {
				ICAO: {
					icao: 'ICAO',
					iata: 'IAT',
					name: 'Test Airport',
					city: 'City',
					country: 'Country',
					elevation: 100,
					lat: '40.0',
					lon: '14.0',
					tz: 'UTC',
				},
			};
			vi.mocked(axios.get).mockResolvedValue({data: mockData});
			const airports = await loadAirports(true);
			expect(airports).toHaveLength(1);
			expect(airports[0].code).toBe('IAT');
		});
	});
});
