import {chromium} from 'playwright-extra';
import stealth from 'puppeteer-extra-plugin-stealth';
import {format} from 'date-fns';
import type {Browser, Page} from 'playwright';
import {logDebug} from '../../logger.ts';
import type {SearchPlugin, Airport, FlightSearchOptions, FlightSearchResult} from '../../types.ts';
import {BotDetectionError} from '../../types.ts';
import {
	COOKIE_SELECTORS,
	COOKIE_BLOCKER_SELECTORS,
	DATE_SELECTORS,
	SEARCH_BUTTON_SELECTORS,
	FLIGHT_CARD_SELECTORS,
	AIRPORT_INPUT_SELECTORS,
	INTERSTITIAL_HEADER_SELECTORS,
	INTERSTITIAL_AGREE_SELECTORS,
} from './constants.ts';

chromium.use(stealth());

export class LufthansaPlugin implements SearchPlugin {
	readonly name = 'Lufthansa';
	readonly code = 'LH';

	private browser: Browser | undefined;
	private currentDelay = 8000;
	private consecutiveFailures = 0;
	private consecutiveSuccesses = 0;

	isValidForOrigin(_airport: Airport): boolean {
		return true;
	}

	async init(show = false): Promise<void> {
		this.browser = await chromium.launch({
			headless: !show,
			args: [
				'--no-sandbox',
				'--disable-setuid-sandbox',
				'--disable-blink-features=AutomationControlled',
				'--disable-dev-shm-usage',
				'--disable-web-security',
				'--disable-features=IsolateOrigins,site-per-process',
			],
		});
	}

	async destroy(): Promise<void> {
		if (this.browser) {
			await this.browser.close();
		}
	}

	async waitForExit(): Promise<void> {
		if (this.browser?.isConnected()) {
			const contexts = this.browser.contexts();
			const hasPages = contexts.some((c) => c.pages().length > 0);
			if (!hasPages) return;

			return new Promise((resolve) => {
				this.browser?.once('disconnected', () => {
					resolve();
				});
			});
		}
	}

	getCurrentDelay(): number {
		const jitter = 0.8 + Math.random() * 0.4;
		return Math.floor(this.currentDelay * jitter);
	}

	recordSuccess(): void {
		this.consecutiveSuccesses++;
		this.consecutiveFailures = 0;
		if (this.consecutiveSuccesses >= 3) {
			this.currentDelay = Math.max(this.currentDelay * 0.8, 4000);
			this.consecutiveSuccesses = 0;
		}
	}

	recordFailure(): void {
		this.consecutiveFailures++;
		this.consecutiveSuccesses = 0;
		this.currentDelay = Math.min(this.currentDelay * 1.5, 30000);
	}

	async searchFlights(options: FlightSearchOptions): Promise<FlightSearchResult[]> {
		if (!this.browser) {
			throw new Error('Browser not initialized. Call init() first.');
		}

		const context = await this.browser.newContext({
			userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
			viewport: {width: 1280, height: 800},
			locale: 'en-GB', // Force en-GB for consistent DD/MM/YYYY date format
			timezoneId: 'Europe/London',
		});

		const page = await context.newPage();

		try {
			await this.handleCookies(page, options);
			await this.fillSearchForm(page, options);

			// Submit Search
			logDebug('Submitting search...');
			const searchBtn = page.locator(SEARCH_BUTTON_SELECTORS.join(', ')).first();
			await searchBtn.waitFor({state: 'visible'});

			// Try standard click first
			try {
				await searchBtn.click({timeout: 2000});
			} catch {
				// Fallback to JS click if blocked
				logDebug('Standard click failed, trying JS click...');
				await searchBtn.evaluate((el: HTMLElement) => {
					el.click();
				});
			}

			await this.handleInterstitial(page);
			await this.waitForResults(page, options);

			// Check for bot detection
			const content = await page.content();
			if (content.includes('Access Denied') || content.includes('unusual traffic')) {
				logDebug('Bot detection triggered (Access Denied / unusual traffic)');
				throw new BotDetectionError(page.url(), 'Access denied by Lufthansa', 'unusual-traffic');
			}

			return await this.parseResults(page, options);
		} catch (error: unknown) {
			if (options.screenshotPath) {
				try {
					await page.screenshot({path: options.screenshotPath.replace('.png', '_error.png'), fullPage: true});
				} catch {
					/* ignore */
				}
			}
			throw error;
		} finally {
			if (!options.show) {
				await context.close();
			}
		}
	}

	private async handleCookies(page: Page, options: FlightSearchOptions): Promise<void> {
		logDebug('Navigating to https://www.lufthansa.com/de/en/homepage');
		await page.goto('https://www.lufthansa.com/de/en/homepage', {waitUntil: 'domcontentloaded', timeout: 60000});

		try {
			logDebug('Handling cookies...');
			await page.waitForTimeout(3000); // Give it time to load

			// 1. Try to click "Agree" button
			let clicked = false;
			for (const selector of COOKIE_SELECTORS) {
				const btn = page.locator(selector).first();
				if (await btn.isVisible()) {
					logDebug(`Found cookie button: ${selector}`);
					await btn.click();
					clicked = true;
					logDebug(`Clicked cookie button: ${selector}`);
					await page.waitForTimeout(1000); // Wait for animation
					break;
				}
			}

			// 2. If not clicked (or even if clicked, to be safe against lingering overlays), remove potential blockers
			await page.evaluate((selectors) => {
				for (const sel of selectors) {
					const els = document.querySelectorAll(sel);
					for (const el of els) {
						el.remove();
					}
				}
				document.body.style.overflow = 'auto';
			}, COOKIE_BLOCKER_SELECTORS);

			if (clicked) {
				logDebug('Cookie banner handled');
			} else {
				logDebug('No cookie banner clicked (might be already accepted or removed)');
			}
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : String(error);
			logDebug(`Cookie handling error: ${errorMessage}`);
		}

		if (options.screenshotPath) {
			await page.screenshot({path: options.screenshotPath.replace('.png', '_1_cookies.png'), fullPage: true});
		}
	}

	private async fillSearchForm(page: Page, options: FlightSearchOptions): Promise<void> {
		// Wait for the form container to ensure page is interactive
		// This is a generic waiting strategy
		try {
			await page.waitForSelector('form, .flight-search-container', {timeout: 10000});
		} catch {
			logDebug('Warning: Could not find form container, attempting to proceed anyway');
		}

		// Trip Type
		if (options.tripType === 'single') {
			logDebug('Selecting One-way trip...');
			const tripBtn = page.locator('.triptype-dropdown-wrapper button[role="combobox"]').first();
			try {
				await tripBtn.waitFor({state: 'visible', timeout: 5000});
				await tripBtn.click();
				await page.locator('ul[role="listbox"] li').filter({hasText: 'One-way'}).first().click();
				await page.waitForTimeout(500);
			} catch {
				logDebug('Could not select trip type (might not be visible or different layout)');
			}
		}

		// Airports
		logDebug(`Filling airports: ${options.origin.code} -> ${options.destination.code}`);
		await this.fillAirport(page, 'From', options.origin.code);
		await this.fillAirport(page, 'To', options.destination.code);

		// Dates
		logDebug(`Selecting dates: ${options.departDate} (return: ${options.returnDate})`);
		await this.selectDates(page, options);

		if (options.screenshotPath) {
			await page.screenshot({path: options.screenshotPath.replace('.png', '_2_form.png'), fullPage: true});
		}

		// Force close overlays
		logDebug('Force closing overlays...');
		await page.keyboard.press('Escape');
		await page.mouse.click(10, 10);
		await page.waitForTimeout(500);
	}

	private async handleInterstitial(page: Page): Promise<void> {
		try {
			// Wait for header to confirm we are on the page
			const privacyHeader = page.locator(INTERSTITIAL_HEADER_SELECTORS.join(', ')).first();
			await privacyHeader.waitFor({state: 'visible', timeout: 5000});

			logDebug('Detected interstitial privacy page. Handling...');

			// Strategy 1: Defined selectors
			let clicked = false;
			for (const selector of INTERSTITIAL_AGREE_SELECTORS) {
				const btn = page.locator(selector).first();
				if (await btn.isVisible()) {
					logDebug(`Found interstitial button via selector: ${selector}`);
					await btn.click();
					clicked = true;
					break;
				}
			}

			// Strategy 2: Exact text match (highly effective for "Agree")
			if (!clicked) {
				logDebug('Trying exact text match for "Agree"...');
				const agreeText = page.getByText('Agree', {exact: true}).first();
				if (await agreeText.isVisible()) {
					await agreeText.click();
					clicked = true;
					logDebug('Clicked element with exact text "Agree"');
				} else {
					const akzeptierenText = page.getByText('Akzeptieren', {exact: true}).first();
					if (await akzeptierenText.isVisible()) {
						await akzeptierenText.click();
						clicked = true;
						logDebug('Clicked element with exact text "Akzeptieren"');
					}
				}
			}

			// Strategy 3: Generic button search (last resort)
			if (!clicked) {
				logDebug('Could not find specific Agree button, trying generic approach...');
				const buttons = await page.$$('button, [role="button"]');
				for (const button of buttons) {
					const text = await button.textContent();
					if (text) {
						const t = text.trim();
						if (t === 'Agree' || t === 'Akzeptieren' || t.includes('Agree') || t.includes('Akzeptieren')) {
							// Avoid "I do not agree" if possible by checking exact match first or length
							if (t.toLowerCase().includes('not agree') || t.toLowerCase().includes('do not')) {
								continue;
							}
							await button.click();
							logDebug(`Clicked generic button: ${t}`);
							clicked = true;
							break;
						}
					}
				}
			}

			if (clicked) {
				logDebug('Interstitial handled, waiting for navigation...');
				await page.waitForTimeout(2000); // Wait for transition
			} else {
				logDebug('Failed to handle interstitial (no button found)');
			}
		} catch {
			// No privacy page appeared or timed out waiting for header
			// logDebug('No interstitial detected');
		}
	}

	private async waitForResults(page: Page, options: FlightSearchOptions): Promise<void> {
		logDebug('Waiting for results URL...');

		// Race condition: specific error message or successful navigation
		try {
			await Promise.race([
				page.waitForURL(/(.*lufthansa\.com\/.*\/booking.*)|(.*shop\.lufthansa\.com\/.*)/, {timeout: 60000}),
				page.waitForSelector('text=Unfortunately due to technical restrictions', {timeout: 60000}),
				page.waitForSelector('text=Access Denied', {timeout: 60000}),
			]);
		} catch {
			// Timeout or other error, we'll check content below
		}

		// Check for specific error content immediately
		const content = await page.content();
		if (content.includes('Unfortunately due to technical restrictions') || content.includes('RefID')) {
			logDebug('Lufthansa blocked request with "technical restrictions" message');
			throw new BotDetectionError(page.url(), 'Technical restrictions / Blocked', 'unusual-traffic');
		}

		if (content.includes('Access Denied')) {
			logDebug('Bot detection triggered (Access Denied)');
			throw new BotDetectionError(page.url(), 'Access denied by Lufthansa', 'unusual-traffic');
		}

		await page.waitForLoadState('networkidle', {timeout: 60000});

		if (options.screenshotPath) {
			await page.screenshot({path: options.screenshotPath, fullPage: true});
		}
	}

	private async parseResults(page: Page, options: FlightSearchOptions): Promise<FlightSearchResult[]> {
		const results: FlightSearchResult[] = [];

		// Strategy 1: Flight Cards
		logDebug('Parsing results...');
		const flightCards = await page.locator(FLIGHT_CARD_SELECTORS.join(', ')).all();
		logDebug(`Found ${flightCards.length} potential flight cards`);

		for (const card of flightCards) {
			const priceText = await card.textContent();
			if (!priceText) continue;

			const priceMatch = /([€$£]|\bEUR\b|\bUSD\b)\s*(\d+(?:[.,]\d+)*)/i.exec(priceText);
			if (priceMatch) {
				results.push({
					airline: 'Lufthansa',
					airport: options.origin.code,
					destination: options.destination.code,
					departDate: options.departDate,
					returnDate: options.returnDate,
					price: Number.parseFloat(priceMatch[2]!.replaceAll(',', '')),
					currency: priceMatch[1]!,
					url: page.url(),
				});
			}
		}

		// Strategy 2: Calendar Price (Fallback)
		if (results.length === 0) {
			logDebug('No flight cards found, trying calendar price fallback...');
			const activeDayPrice = page.locator('button.active .price-amount').first();
			const activeDayCurrency = page.locator('button.active .price-currency-code').first();

			if (await activeDayPrice.isVisible()) {
				const amountStr = await activeDayPrice.textContent();
				const currencyStr = await activeDayCurrency.textContent();

				if (amountStr && currencyStr) {
					logDebug(`Found calendar price: ${amountStr} ${currencyStr}`);
					const price = Number.parseFloat(amountStr.trim());

					results.push({
						airline: 'Lufthansa',
						airport: options.origin.code,
						destination: options.destination.code,
						departDate: options.departDate,
						returnDate: options.returnDate,
						price: price,
						currency: currencyStr.trim(),
						url: page.url(),
					});
				}
			}
		}

		logDebug(`Found ${results.length} results`);
		return results;
	}

	private async fillAirport(page: Page, label: string, code: string): Promise<void> {
		// Use the flexible selectors from constants
		const selectors = AIRPORT_INPUT_SELECTORS(label);
		let inputLocator = null;

		for (const selector of selectors) {
			const loc = page.locator(selector).first();
			if (await loc.isVisible()) {
				inputLocator = loc;
				logDebug(`Found input for ${label} using selector: ${selector}`);
				break;
			}
		}

		if (!inputLocator) {
			// If none found visible, try waiting for the first one as a fallback
			logDebug(`Could not find visible input for ${label}, waiting for first selector...`);
			inputLocator = page.locator(selectors[0]!).first();
		}

		await inputLocator.click();
		await inputLocator.fill('');
		await inputLocator.pressSequentially(code, {delay: 100});
		await page.waitForTimeout(1000);

		const option = page.locator('ul[role="listbox"] li').filter({hasText: code}).first();

		try {
			await option.waitFor({state: 'visible', timeout: 5000});
			await option.click();
		} catch {
			await inputLocator.press('Enter');
		}

		await page.waitForTimeout(500);
	}

	private async selectDates(page: Page, options: FlightSearchOptions): Promise<void> {
		const textInput = page.locator('input[name="enter-date"], input[title="Departure date"]').first();
		if (await textInput.isVisible()) {
			const depDate = new Date(options.departDate);
			const depStr = format(depDate, 'dd/MM/yyyy');

			await textInput.click();
			await textInput.fill(depStr);
			await textInput.press('Enter');

			if (options.tripType === 'round-trip') {
				const retInput = page.locator('input[name="enter-date"]').nth(1);
				if (await retInput.isVisible()) {
					const retDate = new Date(options.returnDate);
					const retStr = format(retDate, 'dd/MM/yyyy');
					await retInput.fill(retStr);
					await retInput.press('Enter');
				}
			}

			await page.waitForTimeout(1000);
			return;
		}

		// Fallback to Calendar
		let calendarOpen = false;

		for (const sel of DATE_SELECTORS) {
			try {
				const el = page.locator(sel).first();
				if (await el.isVisible()) {
					await el.click();
					calendarOpen = true;
					await page.waitForTimeout(500);
					break;
				}
			} catch {
				/* continue */
			}
		}

		if (!calendarOpen) {
			try {
				await page.getByText('Departure date').first().click();
				await page.waitForTimeout(500);
			} catch {
				/* continue */
			}
		}

		const modalInput = page.locator('input[name="enter-date"]').first();
		if (await modalInput.isVisible()) {
			const depDate = new Date(options.departDate);
			const depStr = format(depDate, 'dd/MM/yyyy');
			await modalInput.fill(depStr);
			await modalInput.press('Enter');

			if (options.tripType === 'round-trip') {
				// Often the return date input becomes visible or active after departure date is entered
				const retInput = page.locator('input[name="enter-date"]').nth(1);
				try {
					await retInput.waitFor({state: 'visible', timeout: 2000});
					const retDate = new Date(options.returnDate);
					const retStr = format(retDate, 'dd/MM/yyyy');
					await retInput.fill(retStr);
					await retInput.press('Enter');
				} catch {
					// Maybe it's a single input range picker or just failed to find the second input
					logDebug('Could not find return date input in modal');
				}
			}

			await page.waitForTimeout(500);
			await page.keyboard.press('Escape');
		}
	}
}
