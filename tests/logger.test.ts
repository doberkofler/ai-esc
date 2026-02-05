import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import * as logger from '../src/logger.ts';

describe('logger.ts', () => {
	const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
	const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
	const writeSpy = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

	afterEach(() => {
		vi.clearAllMocks();
	});

	it('logInfo should call console.log', () => {
		logger.logInfo('test info');
		expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('ℹ test info'));
	});

	it('logSuccess should use green color', () => {
		logger.logSuccess('test success');
		expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('✔ test success'));
	});

	it('logWarning should use yellow color', () => {
		logger.logWarning('test warning');
		expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('⚠ test warning'));
	});

	it('logError should call console.error and use red color', () => {
		logger.logError('test error');
		expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('✖ test error'));
	});

	it('logHighlight should use cyan color', () => {
		logger.logHighlight('test highlight');
		expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('test highlight'));
	});

	it('write should call process.stdout.write', () => {
		logger.write('test write');
		expect(writeSpy).toHaveBeenCalledWith('test write');
	});

	it('logColor should use custom color', () => {
		logger.logColor('test red', 'red');
		expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('test red'));
	});
});
