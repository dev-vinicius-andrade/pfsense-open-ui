import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto('http://localhost:4173/login', { waitUntil: 'networkidle', timeout: 15000 });

// Get all input elements and their attributes
const inputs = await page.evaluate(() => {
  const els = document.querySelectorAll('input');
  return Array.from(els).map(e => ({
    type: e.type,
    name: e.name,
    id: e.id,
    ariaLabel: e.getAttribute('aria-label'),
    placeholder: e.placeholder,
    autocomplete: e.autocomplete,
    className: e.className.substring(0, 100),
    parentTag: e.parentElement?.tagName,
    labelText: e.labels?.[0]?.textContent || null,
  }));
});
console.log('=== INPUTS ===');
console.log(JSON.stringify(inputs, null, 2));

// Get form HTML
const formHtml = await page.evaluate(() => {
  const form = document.querySelector('form');
  return form ? form.outerHTML.substring(0, 4000) : 'NO FORM FOUND';
});
console.log('\n=== FORM HTML ===');
console.log(formHtml);

await browser.close();