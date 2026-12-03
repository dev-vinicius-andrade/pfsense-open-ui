import { chromium } from 'playwright';

const BASE = '/pfsense-open-ui';
const URL_PREFIX = `http://localhost:4173${BASE}`;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });

// Start tracing — captures screenshots, DOM snapshots, network logs, and actions
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });

const page = await context.newPage();

await page.goto(`${URL_PREFIX}/login`, { waitUntil: 'load', timeout: 30000 });
await page.waitForSelector('input', { state: 'attached', timeout: 20000 });
console.log('✓ Login page hydrated');

await page.fill('input[autocomplete="username"]', 'admin');
await page.fill('input[autocomplete="current-password"]', 'pfsense');
await page.locator('button[type="submit"]').click();

try {
  await page.waitForURL(url => !url.toString().includes('/login'), { timeout: 10000 });
} catch {}
await page.waitForTimeout(2000);

// Navigate to key pages to capture traces
const pages = [
  { name: 'dashboard', path: '/dashboard' },
  { name: 'firewall-rules', path: '/firewall/rules' },
  { name: 'interfaces', path: '/interfaces' },
  { name: 'services', path: '/services' },
  { name: 'system', path: '/system' },
];

for (const p of pages) {
  try {
    await page.goto(`${URL_PREFIX}${p.path}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(1500);
    console.log(`✓ ${p.name}: ${page.url()}`);
  } catch (e) {
    console.log(`✗ ${p.name}: ${e.message.split('\n')[0]}`);
  }
}

// Stop tracing and save the zip file
await context.tracing.stop({ path: '/tmp/playwright-trace.zip' });
await browser.close();

console.log('\n✓ Trace saved to /tmp/playwright-trace.zip');
console.log('  View it with: npx playwright show-trace --host 0.0.0.0 --port 9323 /tmp/playwright-trace.zip');
console.log('  Or upload to: https://trace.playwright.dev');