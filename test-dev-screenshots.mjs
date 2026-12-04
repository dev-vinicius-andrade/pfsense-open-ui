import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

// Collect console errors to diagnose hydration failures
const consoleErrors = [];
page.on('console', msg => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', err => consoleErrors.push(err.message));

// Use DEV server (port 5173) with VITE_DEMO_MODE=true set at build time
// But dev server uses live env, so we need to check if it picks up demo mode
await page.goto('http://localhost:5173/login', { waitUntil: 'domcontentloaded', timeout: 15000 });

// Wait longer for React hydration on dev server
try {
  await page.waitForSelector('input', { state: 'attached', timeout: 20000 });
  console.log('✓ Inputs found in DOM');
} catch {
  console.log('✗ No inputs found after 20s');
  console.log('Console errors:', consoleErrors.slice(0, 10));
  // Take debug screenshot of whatever rendered
  await page.screenshot({ path: '/tmp/pfsense-dev-debug.png', fullPage: false });
  const html = await page.content();
  console.log('Page HTML length:', html.length);
  console.log('Has #root:', html.includes('id="root"'));
  console.log('Root content:', html.match(/<div id="root">([\s\S]{0,500})/)?.[1] || 'empty');
  await browser.close();
  process.exit(1);
}

// Fill login using autocomplete attributes (MUI-compatible)
try {
  await page.fill('input[autocomplete="username"]', 'admin', { timeout: 5000 });
  console.log('✓ Username filled');
} catch {
  // Fallback: try first text input
  await page.locator('input[type="text"]').first().fill('admin', { timeout: 5000 });
  console.log('✓ Username filled (fallback)');
}

try {
  await page.fill('input[autocomplete="current-password"]', 'pfsense', { timeout: 5000 });
  console.log('✓ Password filled');
} catch {
  await page.locator('input[type="password"]').first().fill('pfsense', { timeout: 5000 });
  console.log('✓ Password filled (fallback)');
}

await page.locator('button[type="submit"]').click({ timeout: 5000 });
console.log('✓ Sign-in clicked');

// Wait for navigation away from login
try {
  await page.waitForURL(url => !url.toString().includes('/login'), { timeout: 10000 });
} catch {
  console.log('⚠ Stayed on login page');
  console.log('Console errors:', consoleErrors.slice(0, 5));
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
  { name: 'settings', path: '/settings' },
];

for (const p of pages) {
  try {
    await page.goto(`http://localhost:5173${p.path}`, { waitUntil: 'domcontentloaded', timeout: 10000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `/tmp/pfsense-${p.name}.png`, fullPage: false });
    console.log(`✓ ${p.name}: ${page.url()}`);
  } catch (e) {
    console.log(`✗ ${p.name}: ${e.message.split('\n')[0]}`);
  }
}

if (consoleErrors.length > 0) {
  console.log('\n=== CONSOLE ERRORS ===');
  consoleErrors.slice(0, 10).forEach(e => console.log('  ', e.substring(0, 200)));
}

await browser.close();
console.log('\nAll screenshots saved to /tmp/pfsense-*.png');