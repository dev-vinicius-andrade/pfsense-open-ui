import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });

// Try preview server first (returns 200)
await page.goto('http://localhost:4173/', { waitUntil: 'networkidle', timeout: 15000 });
await page.screenshot({ path: '/tmp/pfsense-preview.png', fullPage: false });
console.log('Preview URL:', page.url());
console.log('Title:', await page.title());

// Check if we're on login page
const loginForm = await page.$('input[type="password"], input[name="password"]');
console.log('Login form visible:', !!loginForm);

// If login form exists, try demo credentials
if (loginForm) {
  const usernameInput = await page.$('input[type="text"], input[name="username"]');
  if (usernameInput) {
    await usernameInput.fill('admin');
    await loginForm.fill('pfsense');
    const submitBtn = await page.$('button[type="submit"]');
    if (submitBtn) await submitBtn.click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: '/tmp/pfsense-after-login.png', fullPage: false });
    console.log('After login URL:', page.url());
  }
}

await browser.close();
console.log('Screenshots saved to /tmp/pfsense-preview.png and /tmp/pfsense-after-login.png');