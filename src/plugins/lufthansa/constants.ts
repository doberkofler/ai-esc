export const COOKIE_SELECTORS = [
	'#cm-accept-all',
	'button[id*="accept-all"]',
	'button:has-text("Agree to all")',
	'button:has-text("Akzeptieren")',
	'#privacy-assist-accept-button',
];

export const COOKIE_BLOCKER_SELECTORS = ['#__tealiumGDPRcpPrefs', '.consent-manager-overlay', '#consentOverlay', 'div[class*="overlay"][style*="block"]'];

export const DATE_SELECTORS = ['[data-test*="date"]', '[class*="date-input"]', '[id*="date"]', 'input[placeholder*="Departure"]', 'input[placeholder*="Date"]'];

export const SEARCH_BUTTON_SELECTORS = ['maui-button[behavior="submit"]', 'button:has-text("Find flights")'];

export const FLIGHT_CARD_SELECTORS = ['refx-upsell-premium-cont', 'mat-card', '.flight-card'];

export const INTERSTITIAL_HEADER_SELECTORS = [
	'h1:has-text("Privacy settings")',
	'h2:has-text("Privacy settings")',
	'h1:has-text("Privatsphäre-Einstellungen")',
	'h2:has-text("Privatsphäre-Einstellungen")',
];

export const INTERSTITIAL_AGREE_SELECTORS = [
	'button:has-text("Agree")',
	'button:has-text("Akzeptieren")',
	'[role="button"]:has-text("Agree")',
	'[role="button"]:has-text("Akzeptieren")',
	'button:has-text("Continue")',
	'button:has-text("Weiter")',
	'button:has-text("Save")',
	'button:has-text("Speichern")',
	'button[type="submit"]',
	'.btn-primary',
];

// Fallback logic for airports if the specific selector fails
export const AIRPORT_INPUT_SELECTORS = (label: string) => [
	`input[placeholder*="${label}" i]`,
	`label:has-text("${label}") + div input`,
	`input[aria-label*="${label}" i]`,
	// Broad fallback for Lufthansa's complex form
	`input[id*="${label.toLowerCase()}"]`,
];
