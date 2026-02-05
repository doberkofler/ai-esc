export type Airport = {
	code: string;
	name: string;
	city: string;
	country: string;
	lat: number;
	lon: number;
	distance?: number;
	hasIATA?: boolean;
};

export type TripOption = {
	airport: string;
	departDate: string;
	returnDate: string;
	price: number;
	currency: string;
	url: string;
};

export type AFKConfig = {
	from?: string;
	to?: string;
	radius: number;
	start: string;
	end?: string;
	duration: number;
	show?: boolean;
	iataOnly?: boolean;
	plugins?: boolean;
	engine?: string;
	updateAirports?: boolean;
	tripType?: 'single' | 'round-trip';
	debug?: boolean;
};

export type FlightSearchOptions = {
	origin: Airport;
	destination: Airport;
	departDate: string;
	returnDate: string;
	tripType: 'single' | 'round-trip';
	show?: boolean;
	debug?: boolean;
	screenshotPath?: string;
};

export type FlightSearchResult = TripOption & {
	airline: string;
	destination: string;
	screenshot?: string;
	error?: string;
	logs?: string[];
};

export type SearchAttempt = {
	engine: string;
	origin: string;
	destination: string;
	departDate: string;
	returnDate: string;
	status: 'success' | 'failure' | 'error' | 'no-data';
	results: FlightSearchResult[];
	screenshot?: string;
	error?: string;
	logs: string[];
};

export type SearchPlugin = {
	readonly name: string;
	readonly code: string;

	/**
	 * Checks if this plugin can handle flights from the given airport
	 */
	isValidForOrigin(airport: Airport): boolean;

	/**
	 * Searches for flights from origin to destination/anywhere
	 */
	searchFlights(options: FlightSearchOptions): Promise<FlightSearchResult[]>;

	/**
	 * Gets current delay between requests (for rate limiting)
	 */
	getCurrentDelay(): number;

	/**
	 * Records a successful request
	 */
	recordSuccess(): void;

	/**
	 * Records a failed/blocked request
	 */
	recordFailure(): void;

	/**
	 * Initializes the plugin
	 */
	init?(show?: boolean): Promise<void>;

	/**
	 * Cleans up resources
	 */
	destroy?(): Promise<void>;

	/**
	 * Waits for the browser to be closed by the user
	 */
	waitForExit?(): Promise<void>;
};

export type UI = {
	info(message: string): void;
	success(message: string): void;
	warning(message: string): void;
	error(message: string): void;
	highlight(message: string): void;
	log(message: string): void;
	debug(message: string): void;
	write(message: string): void;
	step(message: string): void;
	startSpinner(message: string): void;
	updateSpinner(message: string): void;
	stopSpinner(symbol?: string): void;
};

/**
 * Error thrown when bot detection blocks a request
 */
export class BotDetectionError extends Error {
	constructor(
		public url: string,
		public reason: string,
		public detectionType: 'captcha' | 'unusual-traffic' | 'unknown',
	) {
		super(`Bot detection triggered: ${reason}`);
		this.name = 'BotDetectionError';
	}
}
