import {describe, it, expect, vi, beforeEach} from 'vitest';
import {runEngine} from '../src/engine.ts';
import * as geo from '../src/geo.ts';
import {SearchPluginManager} from '../src/plugin-manager.ts';
import {SilentUI, setUI} from '../src/logger.ts';

setUI(new SilentUI());

vi.mock('../src/geo.ts');

const mockPlugin = {
	name: 'Google Flights',
	code: 'google',
	isValidForOrigin: vi.fn().mockReturnValue(true),
	searchFlights: vi.fn().mockResolvedValue([]),
	getCurrentDelay: vi.fn().mockReturnValue(0),
};

const mockManager = {
	register: vi.fn(),
	init: vi.fn().mockResolvedValue(undefined),
	destroy: vi.fn().mockResolvedValue(undefined),
	getPluginNames: vi.fn().mockReturnValue(['Google Flights']),
	getPlugins: vi.fn().mockReturnValue([mockPlugin]),
	getMaxDelay: vi.fn().mockReturnValue(0),
};

vi.mock('../src/plugin-manager.ts', () => {
	return {
		SearchPluginManager: vi.fn().mockImplementation(function () {
			return mockManager;
		}),
	};
});

describe('engine.ts', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockPlugin.isValidForOrigin.mockReturnValue(true);
		mockPlugin.searchFlights.mockResolvedValue([]);
		mockPlugin.getCurrentDelay.mockReturnValue(0);
		vi.mocked(geo.getResolvedCityData).mockResolvedValue({
			lat: 40.85,
			lon: 14.26,
			displayName: 'Naples, Italy',
		});
		vi.mocked(geo.loadAirports).mockResolvedValue([
			{code: 'NAP', name: 'Naples', city: 'Naples', country: 'Italy', lat: 40.88, lon: 14.29, hasIATA: true},
			{code: 'ROM', name: 'Rome', city: 'Rome', country: 'Italy', lat: 41.9, lon: 12.5, hasIATA: true},
		]);
		vi.mocked(geo.filterAirportsInRadius).mockImplementation((airports, lat, lon) => {
			if (lat === 40.85) return [{code: 'NAP', name: 'Naples', city: 'Naples', country: 'Italy', lat: 40.88, lon: 14.29, hasIATA: true, distance: 5} as any];
			return [{code: 'ROM', name: 'Rome', city: 'Rome', country: 'Italy', lat: 41.9, lon: 12.5, hasIATA: true, distance: 10} as any];
		});

		mockPlugin.searchFlights.mockClear();
		mockManager.init.mockClear();
		mockManager.destroy.mockClear();
		mockManager.register.mockClear();
	});

	it('should throw error if city is missing', async () => {
		await expect(runEngine({} as any)).rejects.toThrow('--from airport/city is required.');
	});

	it('should throw error if no airports found in radius', async () => {
		vi.mocked(geo.filterAirportsInRadius).mockReturnValue([]);
		await expect(runEngine({from: 'UnknownCity', to: 'ROM', radius: 10, start: '2026-03-15', duration: 3})).rejects.toThrow(
			'No origins found for: UnknownCity',
		);
	});

	it('should initialize and run for valid inputs', async () => {
		await runEngine({
			from: 'Naples',
			to: 'ROM',
			radius: 50,
			start: '2026-03-15',
			end: '2026-03-15',
			duration: 3,
			show: false,
		});

		expect(geo.getResolvedCityData).toHaveBeenCalledWith('Naples');
		expect(mockManager.init).toHaveBeenCalled();
		expect(mockPlugin.searchFlights).toHaveBeenCalled();
		expect(mockManager.destroy).toHaveBeenCalled();
	});

	it('should handle date ranges', async () => {
		await runEngine({
			from: 'Naples',
			to: 'ROM',
			radius: 50,
			start: '2026-03-15',
			end: '2026-03-16', // 2 days
			duration: 3,
		});

		// 1 airport * 2 dates = 2 searches
		expect(mockPlugin.searchFlights).toHaveBeenCalledTimes(2);
	});

	it('should use specified engine', async () => {
		await runEngine({
			from: 'Naples',
			to: 'ROM',
			radius: 50,
			start: '2026-03-15',
			duration: 3,
			engine: 'lufthansa',
		});
		expect(mockManager.register).toHaveBeenCalled();
	});

	it('should handle results and sorting', async () => {
		mockPlugin.searchFlights.mockResolvedValueOnce([
			{airline: 'LH', price: 100, currency: '€', airport: 'NAP', destination: 'FRA', departDate: '2026-03-15', returnDate: '2026-03-20', url: ''},
		]);
		await runEngine({
			from: 'Naples',
			to: 'ROM',
			radius: 50,
			start: '2026-03-15',
			duration: 3,
		});
		expect(mockPlugin.searchFlights).toHaveBeenCalled();
	});
});
