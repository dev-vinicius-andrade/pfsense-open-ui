import { chromium } from 'playwright';

const BASE = '/pfsense-open-ui';
const URL_PREFIX = `http://localhost:4173${BASE}`;

// Launch headed (non-headless) on the virtual display for noVNC viewing
const browser = await chromium.launch({
  headless: false,
  executablePath: '/root/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--display=:99',
    '--window-size=1920,1080',
    '--start-maximized',
  ],
});

const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const page = await context.newPage();

console.log('🖥️  Headed browser launched on DISPLAY=:99');
console.log('👀 Watch live at: https://ai.homel4b.dev/playwright/ghostcli/vnc/vnc.html');
console.log('');

// Login
await page.goto(`${URL_PREFIX}/login`, { waitUntil: 'load', timeout: 30000 });
await page.waitForSelector('input', { state: 'attached', timeout: 20000 });
console.log('✓ Login page loaded');

await page.fill('input[autocomplete="username"]', 'admin');
await page.fill('input[autocomplete="current-password"]', 'pfsense');
await page.locator('button[type="submit"]').click();
console.log('✓ Login submitted');

try {
  await page.waitForURL(url => !url.toString().includes('/login'), { timeout: 10000 });
} catch {}
await page.waitForTimeout(2000);
console.log('✓ Dashboard loaded:', page.url());

// Navigate through key pages with pauses so you can watch in noVNC
const pages = [
  { name: 'Firewall Rules', path: '/firewall/rules' },
  { name: 'Interfaces', path: '/interfaces' },
  { name: 'Services', path: '/services' },
  { name: 'System', path: '/system' },
  { name: 'VPN', path: '/vpn' },
  { name: 'NAT', path: '/nat' },
  { name: 'Monitoring', path: '/monitoring' },
  { name: 'Settings', path: '/ui-preferences' },
];

for (const p of pages) {
  try {
    await page.goto(`${URL_PREFIX}${p.path}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await page.waitForTimeout(3000); // 3s pause per page so you can see it in noVNC
    console.log(`✓ ${p.name}: ${page.url()}`);
  } catch (e) {
    console.log(`✗ ${p.name}: ${e.message.split('\n')[0]}`);
  }
}

console.log('');
console.log('✅ All pages visited. Browser will stay open for 30 more seconds...');
console.log('   Watch at: https://ai.homel4b.dev/playwright/ghostcli/vnc/vnc.html');
await page.waitForTimeout(30000);

await browser.close();
console.log('🔒 Browser closed.');