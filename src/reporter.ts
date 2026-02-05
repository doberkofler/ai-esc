import fs from 'node:fs';
import path from 'node:path';
import type {SearchAttempt, FlightSearchResult} from './types.ts';

export class Reporter {
	private readonly reportDir: string;
	private readonly screenshotsDir: string;

	constructor() {
		this.reportDir = path.resolve(process.cwd(), 'reports');
		this.screenshotsDir = path.resolve(this.reportDir, 'screenshots');
		this.ensureDirectories();
	}

	private ensureDirectories() {
		if (!fs.existsSync(this.reportDir)) {
			fs.mkdirSync(this.reportDir, {recursive: true});
		}
		if (!fs.existsSync(this.screenshotsDir)) {
			fs.mkdirSync(this.screenshotsDir, {recursive: true});
		}
	}

	public generateReport(attempts: SearchAttempt[]): string {
		const allResults = attempts.flatMap((a) => a.results).sort((a, b) => a.price - b.price);
		const html = this.buildHtml(attempts, allResults);
		const reportPath = path.join(this.reportDir, 'index.html');
		fs.writeFileSync(reportPath, html);
		return reportPath;
	}

	private buildResultsTable(results: FlightSearchResult[]): string {
		if (results.length === 0) return '<p>No results found in this session.</p>';

		return `
        <table>
            <thead>
                <tr>
                    <th>Price</th>
                    <th>Airline</th>
                    <th>Route</th>
                    <th>Date</th>
                    <th>Link</th>
                </tr>
            </thead>
            <tbody>
                ${results
									.map(
										(r) => `
                <tr>
                    <td class="price">${r.currency}${r.price}</td>
                    <td>${r.airline}</td>
                    <td>${r.airport} &rarr; ${r.destination}</td>
                    <td>${r.departDate}</td>
                    <td><a href="${r.url}" target="_blank" class="btn">View Deal</a></td>
                </tr>
                `,
									)
									.join('')}
            </tbody>
        </table>
        `;
	}

	private buildHtml(attempts: SearchAttempt[], results: FlightSearchResult[]): string {
		const successAttempts = attempts.filter((a) => a.status === 'success');

		return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ESC Flight Scraper Report</title>
    <style>
        :root {
            --primary: #2563eb;
            --success: #16a34a;
            --error: #dc2626;
            --warning: #ca8a04;
            --bg: #f8fafc;
            --text: #1e293b;
        }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; margin: 0; padding: 2rem; }
        .container { max-width: 1200px; margin: 0 auto; }
        h1 { border-bottom: 2px solid #e2e8f0; padding-bottom: 1rem; margin-bottom: 2rem; }
        .summary-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem; margin-bottom: 2rem; }
        .card { background: white; padding: 1.5rem; border-radius: 0.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .card h3 { margin: 0 0 0.5rem 0; font-size: 0.875rem; text-transform: uppercase; color: #64748b; }
        .card .value { font-size: 1.5rem; font-weight: bold; }
        
        table { width: 100%; border-collapse: collapse; background: white; border-radius: 0.5rem; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.1); margin-bottom: 2rem; }
        th, td { padding: 1rem; text-align: left; border-bottom: 1px solid #e2e8f0; }
        th { background: #f1f5f9; font-weight: 600; }
        tr:last-child td { border-bottom: none; }
        .price { color: var(--success); font-weight: bold; }
        .btn { display: inline-block; padding: 0.5rem 1rem; background: var(--primary); color: white; text-decoration: none; border-radius: 0.25rem; font-size: 0.875rem; }
        
        .debug-section { margin-top: 3rem; }
        .attempt-card { background: white; border: 1px solid #e2e8f0; border-radius: 0.5rem; margin-bottom: 1rem; overflow: hidden; }
        .attempt-header { padding: 1rem; background: #f1f5f9; cursor: pointer; display: flex; justify-content: space-between; align-items: center; }
        .attempt-header:hover { background: #e2e8f0; }
        .attempt-content { padding: 1rem; display: none; }
        .attempt-content.show { display: block; }
        .status-badge { padding: 0.25rem 0.5rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 600; }
        .status-success { background: #dcfce7; color: #166534; }
        .status-failure { background: #fee2e2; color: #991b1b; }
        .screenshot { max-width: 100%; border: 1px solid #e2e8f0; margin-top: 1rem; border-radius: 0.25rem; }
        .logs { background: #1e293b; color: #f8fafc; padding: 1rem; border-radius: 0.25rem; font-family: monospace; font-size: 0.875rem; overflow-x: auto; margin-top: 1rem; }
    </style>
</head>
<body>
    <div class="container">
        <h1>Flight Scraper Report</h1>
        
        <div class="summary-grid">
            <div class="card">
                <h3>Total Attempts</h3>
                <div class="value">${attempts.length}</div>
            </div>
            <div class="card">
                <h3>Results Found</h3>
                <div class="value">${results.length}</div>
            </div>
            <div class="card">
                <h3>Success Rate</h3>
                <div class="value">${Math.round((successAttempts.length / (attempts.length || 1)) * 100)}%</div>
            </div>
        </div>

        <h2>Best Deals</h2>
        ${this.buildResultsTable(results)}

        <div class="debug-section">
            <h2>Debug Sessions</h2>
            ${attempts
							.map(
								(a, i) => `
            <div class="attempt-card">
                <div class="attempt-header" onclick="toggleDebug(${i})">
                    <div>
                        <strong>${a.engine}</strong>: ${a.origin} &rarr; ${a.destination} (${a.departDate})
                    </div>
                    <span class="status-badge status-${a.status === 'success' ? 'success' : 'failure'}">${a.status.toUpperCase()}</span>
                </div>
                <div id="debug-${i}" class="attempt-content">
                    ${a.error ? `<p style="color:var(--error)"><strong>Error:</strong> ${a.error}</p>` : ''}
                    ${a.screenshot ? `<img src="screenshots/${path.basename(a.screenshot)}" class="screenshot" alt="Session Screenshot">` : '<p>No screenshot available.</p>'}
                    ${a.logs.length > 0 ? `<div class="logs"><div>${a.logs.join('</div><div>')}</div></div>` : ''}
                </div>
            </div>
            `,
							)
							.join('')}
        </div>
    </div>

    <script>
        function toggleDebug(index) {
            const content = document.getElementById('debug-' + index);
            content.classList.toggle('show');
        }
    </script>
</body>
</html>`;
	}
}
