import { chromium } from 'playwright';

const BASE = '/pfsense-open-ui';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();

// Capture ALL console messages, errors, and failed requests
const logs = [];
page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`));
page.on('pageerror', err => logs.push(`[PAGE_ERROR] ${err.message}`));
page.on('requestfailed', req => logs.push(`[REQ_FAIL] ${req.url()} ${req.failure()?.errorText}`));

await page.goto(`http://localhost:4173${BASE}/login`, { waitUntil: 'load', timeout: 30000 });

// Wait extra time for async hydration
await page.waitForTimeout(5000);

// Check what's actually in the DOM
const domState = await page.evaluate(() => {
 const root = document.getElementById('root');
 return {
 rootExists: !!root,
 rootInnerHTML: root?.innerHTML?.substring(0, 1000) || 'N/A',
 inputCount: document.querySelectorAll('input').length,
 buttonCount: document.querySelectorAll('button').length,
 bodyText: document.body.innerText.substring(0, 500),
 scriptTags: Array.from(document.querySelectorAll('script[src]')).map(s => s.src),
 };
});

console.log('=== DOM STATE ===');
console.log(JSON.stringify(domState, null, 2));

console.log('\n=== CONSOLE LOGS ===');
logs.forEach(l => console.log(l));

// Take screenshot regardless
await page.screenshot({ path: '/tmp/pfsense-debug-hydration.png', fullPage: false });
console.log('\nScreenshot saved to /tmp/pfsense-debug-hydration.png');

await browser.close();