import chalk from 'chalk';
import ora, {type Ora} from 'ora';
import type {UI} from './types.ts';

const symbols = {
	info: 'ℹ',
	success: '✔',
	warning: '⚠',
	error: '✖',
	debug: '⚙',
	step: '➜',
} as const;

export class ConsoleUI implements UI {
	private spinner: Ora | null = null;
	private debugEnabled = false;

	setDebug(enabled: boolean): void {
		this.debugEnabled = enabled;
	}

	info(message: string): void {
		this.stopSpinner();
		// eslint-disable-next-line no-console
		console.log(`${chalk.blue(symbols.info)} ${message}`);
	}

	success(message: string): void {
		this.stopSpinner();
		// eslint-disable-next-line no-console
		console.log(`${chalk.green(symbols.success)} ${message}`);
	}

	warning(message: string): void {
		this.stopSpinner();
		// eslint-disable-next-line no-console
		console.log(`${chalk.yellow(symbols.warning)} ${message}`);
	}

	error(message: string): void {
		this.stopSpinner();
		// eslint-disable-next-line no-console
		console.error(`${chalk.red(symbols.error)} ${message}`);
	}

	highlight(message: string): void {
		this.stopSpinner();
		// eslint-disable-next-line no-console
		console.log(chalk.cyan.bold(message));
	}

	log(message: string): void {
		this.stopSpinner();
		// eslint-disable-next-line no-console
		console.log(message);
	}

	debug(message: string): void {
		if (this.debugEnabled) {
			this.stopSpinner();
			// eslint-disable-next-line no-console
			console.log(chalk.gray(`${symbols.debug} ${message}`));
		}
	}

	write(message: string): void {
		this.stopSpinner();
		process.stdout.write(message);
	}

	step(message: string): void {
		this.stopSpinner();
		// eslint-disable-next-line no-console
		console.log(`${chalk.magenta(symbols.step)} ${message}`);
	}

	startSpinner(message: string): void {
		this.stopSpinner();
		this.spinner = ora(message).start();
	}

	updateSpinner(message: string): void {
		if (this.spinner) {
			this.spinner.text = message;
		}
	}

	stopSpinner(symbol?: string): void {
		if (this.spinner) {
			if (symbol) {
				this.spinner.stopAndPersist({symbol});
			} else {
				this.spinner.stop();
			}
			this.spinner = null;
		}
	}
}

export class SilentUI implements UI {
	info(): void {
		/* No-op */
	}
	success(): void {
		/* No-op */
	}
	warning(): void {
		/* No-op */
	}
	error(): void {
		/* No-op */
	}
	highlight(): void {
		/* No-op */
	}
	log(): void {
		/* No-op */
	}
	debug(): void {
		/* No-op */
	}
	write(): void {
		/* No-op */
	}
	step(): void {
		/* No-op */
	}
	startSpinner(): void {
		/* No-op */
	}
	updateSpinner(): void {
		/* No-op */
	}
	stopSpinner(): void {
		/* No-op */
	}
}

let currentUI: UI = new ConsoleUI();

export function setUI(ui: UI): void {
	currentUI = ui;
}

export function setDebug(enabled: boolean): void {
	if (currentUI instanceof ConsoleUI) {
		currentUI.setDebug(enabled);
	}
}

export function logInfo(message: string): void {
	currentUI.info(message);
}

export function logSuccess(message: string): void {
	currentUI.success(message);
}

export function logWarning(message: string): void {
	currentUI.warning(message);
}

export function logError(message: string): void {
	currentUI.error(message);
}

export function logHighlight(message: string): void {
	currentUI.highlight(message);
}

export function log(message: string): void {
	currentUI.log(message);
}

export function logDebug(message: string): void {
	currentUI.debug(message);
}

export function logStep(message: string): void {
	currentUI.step(message);
}

export function write(message: string): void {
	currentUI.write(message);
}

export function logColor(message: string, color: string): void {
	const colorFn = (chalk as unknown as Record<string, (msg: string) => string>)[color];
	if (colorFn) {
		currentUI.log(colorFn(message));
	} else {
		currentUI.log(message);
	}
}

export function startSpinner(message: string): void {
	currentUI.startSpinner(message);
}

export function updateSpinner(message: string): void {
	currentUI.updateSpinner(message);
}

export function stopSpinner(symbol?: string): void {
	currentUI.stopSpinner(symbol);
}
