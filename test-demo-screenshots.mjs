import { chromium } from 'playwright';

// Vite dev server in demo mode uses base: '/pfsense-open-ui/'
const BASE = '/pfsense-open-ui';
const URL_PREFIX = `http://localhost:4173${BASE}`;

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  bypassCSP: true,
});
const page = await context.newPage();

// Capture console errors for debugging
const consoleErrors = [];
page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', err => consoleErrors.push(err.message));

await page.goto(`${URL_PREFIX}/login`, { waitUntil: 'load', timeout: 30000 });

// Wait for React hydration
try {
  await page.waitForSelector('input', { state: 'attached', timeout: 20000 });
  console.log('✓ Login page hydrated');
} catch {
  console.log('✗ Login page failed to hydrate');
  console.log('Console errors:', consoleErrors.slice(0, 5));
  await page.screenshot({ path: '/tmp/pfsense-debug.png', fullPage: false });
  const html = await page.content();
  console.log('Root innerHTML:', html.match(/<div id="root">([\s\S]{0,500})/)?.[1] || 'empty');
  await browser.close();
  process.exit(1);
}

// Fill login form
await page.fill('input[autocomplete="username"]', 'admin', { timeout: 5000 }).catch(async () => {
  await page.locator('input[type="text"]').first().fill('admin');
});
await page.fill('input[autocomplete="current-password"]', 'pfsense', { timeout: 5000 }).catch(async () => {
  await page.locator('input[type="password"]').first().fill('pfsense');
});
await page.locator('button[type="submit"]').click({ timeout: 5000 });
console.log('✓ Login submitted');

try {
  await page.waitForURL(url => !url.toString().includes('/login'), { timeout: 10000 });
} catch {
  console.log('⚠ Stayed on login page');
}
await page.waitForTimeout(2000);
await page.screenshot({ path: '/tmp/pfsense-dashboard.png', fullPage: false });
console.log('Dashboard URL:', page.url());

// Screenshot key pages
const pages = [
  { name: 'firewall-rules', path: '/firewall/rules' },
  { name: 'interfaces', path: '/interfaces' },
  { name: 'services', path: '/services' },
  { name: 'system', path: '/system' },
  { name: 'vpn', path: '/vpn' },
  { name: 'nat', path: '/nat' },
  { name: 'monitoring', path: '/monitoring' },
  { name: 'settings', path: '/ui-preferences' },
];

for (const p of pages) {
  try {
    await page.goto(`${URL_PREFIX}${p.path}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `/tmp/pfsense-${p.name}.png`, fullPage: false });
    console.log(`✓ ${p.name}: ${page.url()}`);
  } catch (e) {
    console.log(`✗ ${p.name}: ${e.message.split('\n')[0]}`);
  }
}

if (consoleErrors.length > 0) {
  console.log('\n=== CONSOLE ERRORS ===');
  consoleErrors.slice(0, 10).forEach(e => console.log(' ', e.substring(0, 200)));
}

await browser.close();
console.log('\nAll screenshots saved to /tmp/pfsense-*.png');