import type {SearchPlugin, Airport, FlightSearchOptions, FlightSearchResult} from './types.ts';
import {logError} from './logger.ts';

export class SearchPluginManager {
	private plugins: SearchPlugin[] = [];

	register(plugin: SearchPlugin): void {
		this.plugins.push(plugin);
	}

	async init(show = false): Promise<void> {
		for (const plugin of this.plugins) {
			if (plugin.init) {
				await plugin.init(show);
			}
		}
	}

	async destroy(): Promise<void> {
		for (const plugin of this.plugins) {
			if (plugin.destroy) {
				try {
					await plugin.destroy();
				} catch (error: unknown) {
					const msg = error instanceof Error ? error.message : 'Unknown error';
					logError(`Error destroying ${plugin.name}: ${msg}`);
				}
			}
		}
	}

	async waitForExit(): Promise<void> {
		const waiters: Promise<void>[] = [];
		for (const plugin of this.plugins) {
			if (plugin.waitForExit) {
				waiters.push(plugin.waitForExit());
			}
		}
		if (waiters.length > 0) {
			await Promise.all(waiters);
		}
	}

	/**
	 * Get all plugins that can handle flights from the given origin
	 */
	getPluginsForOrigin(origin: Airport): SearchPlugin[] {
		return this.plugins.filter((plugin) => plugin.isValidForOrigin(origin));
	}

	/**
	 * Search for flights using all applicable plugins
	 */
	async searchFlights(options: FlightSearchOptions): Promise<FlightSearchResult[]> {
		const validPlugins = this.getPluginsForOrigin(options.origin);
		if (validPlugins.length === 0) {
			return [];
		}

		const results = await Promise.all(
			validPlugins.map(async (plugin) => {
				try {
					const pluginResults = await plugin.searchFlights(options);
					plugin.recordSuccess();
					return pluginResults;
				} catch (error: unknown) {
					plugin.recordFailure();
					const msg = error instanceof Error ? error.message : 'Unknown error';
					logError(`Error in ${plugin.name}: ${msg}`);
					return [];
				}
			}),
		);

		return results.flat();
	}

	/**
	 * Get the maximum delay across all plugins (for rate limiting)
	 */
	getMaxDelay(): number {
		return Math.max(...this.plugins.map((p) => p.getCurrentDelay()), 0);
	}

	getPluginNames(): string[] {
		return this.plugins.map((p) => p.name);
	}

	getPlugins(): SearchPlugin[] {
		return this.plugins;
	}
}
