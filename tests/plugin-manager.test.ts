import {describe, it, expect, vi, beforeEach} from 'vitest';
import {SearchPluginManager} from '../src/plugin-manager.ts';
import type {SearchPlugin, Airport} from '../src/types.ts';
import {SilentUI, setUI} from '../src/logger.ts';

setUI(new SilentUI());

describe('SearchPluginManager', () => {
	let manager: SearchPluginManager;

	const mockPlugin = (name: string, isValid: boolean = true): SearchPlugin => ({
		name,
		code: name.toLowerCase(),
		init: vi.fn(),
		destroy: vi.fn(),
		searchFlights: vi.fn().mockResolvedValue([]),
		isValidForOrigin: vi.fn().mockReturnValue(isValid),
		getCurrentDelay: vi.fn().mockReturnValue(0),
		recordSuccess: vi.fn(),
		recordFailure: vi.fn(),
	});

	beforeEach(() => {
		manager = new SearchPluginManager();
	});

	it('should register plugins', () => {
		const plugin = mockPlugin('Test');
		manager.register(plugin);
		expect(manager.getPluginNames()).toContain('Test');
	});

	it('should initialize all plugins', async () => {
		const p1 = mockPlugin('P1');
		const p2 = mockPlugin('P2');
		manager.register(p1);
		manager.register(p2);
		await manager.init(true);
		expect(p1.init).toHaveBeenCalledWith(true);
		expect(p2.init).toHaveBeenCalledWith(true);
	});

	it('should destroy all plugins', async () => {
		const p1 = mockPlugin('P1');
		const p2 = mockPlugin('P2');
		manager.register(p1);
		manager.register(p2);
		await manager.destroy();
		expect(p1.destroy).toHaveBeenCalled();
		expect(p2.destroy).toHaveBeenCalled();
	});

	it('should handle errors during destroy', async () => {
		const p1 = mockPlugin('P1');
		(p1.destroy as any).mockRejectedValue(new Error('Fail'));
		manager.register(p1);
		await expect(manager.destroy()).resolves.toBeUndefined();
	});

	it('should filter plugins for origin', () => {
		const p1 = mockPlugin('P1', true);
		const p2 = mockPlugin('P2', false);
		manager.register(p1);
		manager.register(p2);
		const origin = {code: 'NAP'} as Airport;
		const results = manager.getPluginsForOrigin(origin);
		expect(results).toHaveLength(1);
		expect(results[0].name).toBe('P1');
	});

	it('should search with valid plugins', async () => {
		const p1 = mockPlugin('P1', true);
		(p1.searchFlights as any).mockResolvedValue([{airline: 'A1'}]);
		manager.register(p1);
		const origin = {code: 'NAP'} as Airport;
		const results = await manager.searchFlights({
			origin,
			destination: origin, // Dummy for test
			departDate: '2024-03-20',
			returnDate: '2024-03-25',
			tripType: 'round-trip',
		});
		expect(results).toHaveLength(1);
		expect(p1.recordSuccess).toHaveBeenCalled();
	});

	it('should handle plugin search errors', async () => {
		const p1 = mockPlugin('P1', true);
		(p1.searchFlights as any).mockRejectedValue(new Error('Search failed'));
		manager.register(p1);
		const origin = {code: 'NAP'} as Airport;
		const results = await manager.searchFlights({
			origin,
			destination: origin, // Dummy for test
			departDate: '2024-03-20',
			returnDate: '2024-03-25',
			tripType: 'round-trip',
		});
		expect(results).toHaveLength(0);
		expect(p1.recordFailure).toHaveBeenCalled();
	});

	it('should return empty results if no plugins available', async () => {
		const origin = {code: 'NAP'} as Airport;
		const results = await manager.searchFlights({
			origin,
			destination: origin, // Dummy for test
			departDate: '2024-03-20',
			returnDate: '2024-03-25',
			tripType: 'round-trip',
		});
		expect(results).toHaveLength(0);
	});

	it('should calculate max delay', () => {
		const p1 = mockPlugin('P1');
		const p2 = mockPlugin('P2');
		(p1.getCurrentDelay as any).mockReturnValue(100);
		(p2.getCurrentDelay as any).mockReturnValue(500);
		manager.register(p1);
		manager.register(p2);
		expect(manager.getMaxDelay()).toBe(500);
	});

	it('should return all plugins', () => {
		const p1 = mockPlugin('P1');
		manager.register(p1);
		expect(manager.getPlugins()).toHaveLength(1);
		expect(manager.getPlugins()[0].name).toBe('P1');
	});
});
