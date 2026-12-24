import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { SignInRefused, parseJson } from './session.mjs';
import { installDemoBridge } from './demo.mjs';
import { readZip, writeZip } from './zip.mjs';

const VIEWPORT = { width: 1440, height: 900 };
/** What the recorded browser holds instead of a token. The real one is added outside of it. */
const PLACEHOLDER_AUTH = JSON.stringify({
  state: { token: 'added-outside-the-browser', user: { username: 'ui-test', privileges: [] }, isAuthenticated: true },
  version: 0,
});
/** Keys of API answers whose values are secrets of the firewall itself (keys, hashes). */
const SECRET_KEY = /^(prv|privatekey|private_key|presharedkey|pre_shared_key|preshared_key|password|.*_password|bcrypt-hash|sha512-hash|md5-hash|shared_key|tls|authorizedkeys|ipsecpsk)$/i;

export async function launchBrowser({ headless, slow, certificate }) {
  const options = {
    headless,
    slowMo: slow,
    // Ctrl+C has to reach the cleanup, so Playwright must not end the process by itself.
    handleSIGINT: false,
    handleSIGTERM: false,
    handleSIGHUP: false,
    // Accepts this one certificate and nothing else; other TLS errors still stop the browser.
    args: certificate && !certificate.trusted ? [`--ignore-certificate-errors-spki-list=${certificate.spki}`] : [],
  };
  const candidates = [
    ...(fs.existsSync(chromium.executablePath()) ? [{ name: 'Chromium (Playwright)', launch: {} }] : []),
    { name: 'Google Chrome', launch: { channel: 'chrome' } },
    { name: 'Microsoft Edge', launch: { channel: 'msedge' } },
  ];
  for (const candidate of candidates) {
    try {
      const browser = await chromium.launch({ ...options, ...candidate.launch });
      return { browser, name: `${candidate.name} ${browser.version()}` };
    } catch {
      // Not installed; try the next one.
    }
  }
  throw new Error('No usable browser. Run: npx playwright install chromium');
}

/** Video needs Playwright's ffmpeg, which an installed Chrome or Edge does not bring along. */
export async function canRecordVideo(browser, dir) {
  const context = await browser.newContext({ recordVideo: { dir } }).catch(() => undefined);
  try {
    await (await context?.newPage())?.close();
    return Boolean(context);
  } catch {
    return false;
  } finally {
    await context?.close().catch(() => undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** Collects what goes wrong in a page between two looks at it. */
class Problems {
  #found = [];
  add(kind, text) {
    if (!this.#found.some((p) => p.kind === kind && p.text === text)) this.#found.push({ kind, text });
  }
  take() {
    return this.#found.splice(0);
  }
}

/** Calls the UI copes with by design: the API simply does not have them, and the page says so. */
const EXPECTED_FAILURES = [
  { method: 'GET', path: '/services/dns_forwarder/settings', status: [404] },
  { method: 'GET', path: '/system/update', status: [404, 405] },
  // Without the Cron package; the cron job test says so.
  { method: 'GET', path: '/services/cron/jobs', status: [404, 424] },
];
const isExpectedFailure = (call) =>
  EXPECTED_FAILURES.some((e) => e.method === call.method && e.path === call.path && e.status.includes(call.status));

/**
 * Answers the page's API calls from Node: the guard looks at each one, the session adds the token,
 * and the result is noted for the report. This is also why the page needs no credentials at all.
 */
export async function connectApi(context, { session, guard, secrets, problems, calls, onRefused }) {
  const pending = new Set();
  await context.route('**/api/v2/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const call = { method: request.method(), path: url.pathname.replace(/^.*?\/api\/v2/, ''), status: 0 };
    const started = Date.now();
    pending.add(call);
    try {
      const raw = request.postDataBuffer();
      const body = raw?.length ? parseJson(raw) : undefined;
      const refusal = await guard.refusal(call.method, call.path, Object.fromEntries(url.searchParams), body);
      if (refusal) {
        call.status = 403;
        call.message = `stopped by the suite: ${refusal}`;
        problems.add('blocked', `${call.method} ${call.path} ${call.message}`);
        await route.fulfill({ status: 403, json: { code: 403, message: `Stopped by the test suite: ${refusal}` } });
        return;
      }
      const response = await session.send({
        method: call.method,
        path: `/api/v2${call.path}${url.search}`,
        headers: raw?.length ? { 'content-type': 'application/json' } : {},
        body: raw,
      });
      const json = parseJson(response.body);
      rememberSecrets(json, secrets);
      call.status = response.status;
      call.data = json?.data;
      if (response.status >= 400) {
        call.message = String(json?.message ?? '').slice(0, 300);
        if (!isExpectedFailure(call)) problems.add('api', `${call.method} ${call.path} -> ${call.status} ${call.message}`.trim());
      }
      await route.fulfill({ status: response.status, contentType: response.contentType, body: response.body });
    } catch (error) {
      if (error instanceof SignInRefused) onRefused(error);
      call.message = error.message;
      problems.add('api', `${call.method} ${call.path} failed: ${error.message}`);
      await route.fulfill({ status: 502, json: { code: 502, message: 'The test suite got no answer from the firewall.' } }).catch(() => undefined);
    } finally {
      call.ms = Date.now() - started;
      pending.delete(call);
      calls.push(call);
    }
  });
  return pending;
}

function rememberSecrets(value, secrets) {
  if (Array.isArray(value)) for (const item of value) rememberSecrets(item, secrets);
  else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === 'string' && item.length >= 8 && SECRET_KEY.test(key)) secrets.add(item);
      else rememberSecrets(item, secrets);
    }
  }
}

/** Signs in through the real form, in a window that is neither recorded nor traced. */
export async function signInThroughPage({ browser, loginUrl, session }) {
  const context = await browser.newContext({ viewport: VIEWPORT, serviceWorkers: 'block' });
  const secrets = session.secrets;
  let status;
  try {
    await context.addInitScript(() => localStorage.setItem('pfsense-starter-prompt-v1', 'dismissed'));
    await context.route('**/api/v2/**', async (route) => {
      const request = route.request();
      if (!request.url().endsWith('/api/v2/auth/jwt') || request.method() !== 'POST') {
        // The dashboard is not needed here; it is tested later, in a recorded window.
        await route.abort();
        return;
      }
      const response = await session.backend.request({
        method: 'POST',
        path: '/api/v2/auth/jwt',
        headers: { authorization: (await request.headerValue('authorization')) ?? '' },
      });
      status = response.status;
      const token = parseJson(response.body)?.data?.token;
      if (token) {
        secrets.add(token);
        session.adopt(token);
      }
      await route.fulfill(
        token
          ? { status: 200, json: { code: 200, status: 'ok', data: { token: 'added-outside-the-browser' } } }
          : { status: response.status, contentType: response.contentType, body: response.body },
      );
    });
    const page = await context.newPage();
    await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
    const password = page.locator('input[type="password"]');
    await password.waitFor({ timeout: 30_000 });
    await session.withCredentials(async (username, secret) => {
      try {
        await page.locator('form input:not([type="password"]):not([type="checkbox"])').first().fill(username);
        await password.fill(secret);
      } catch {
        // The original error lists the filled value.
        throw new Error('The sign-in form could not be filled in.');
      }
    });
    await page.locator('button[type="submit"]').click();
    await password.waitFor({ state: 'detached', timeout: 30_000 }).catch(() => undefined);
    if (await password.isVisible()) {
      throw status === 401 || status === 403 ? new SignInRefused() : new Error(`Signing in did not work${status ? ` (HTTP ${status})` : ''}.`);
    }
    // The demo signs in without calling the API; there the session fetches its first token by itself.
  } finally {
    await context.close();
  }
}

/** One recorded browser context: video, trace, banner, API connection. */
export class RecordedPage {
  static async open({ browser, name, paths, video, demo, api }) {
    const self = new RecordedPage();
    self.name = name;
    self.paths = paths;
    self.secrets = api.secrets;
    self.problems = new Problems();
    self.calls = [];
    self.context = await browser.newContext({
      viewport: VIEWPORT,
      serviceWorkers: 'block',
      acceptDownloads: false,
      ...(video ? { recordVideo: { dir: paths.temp, size: VIEWPORT } } : {}),
    });
    self.context.setDefaultTimeout(20_000);
    await self.context.addInitScript(prepareWindow, PLACEHOLDER_AUTH);
    self.pending = await connectApi(self.context, { ...api, problems: self.problems, calls: self.calls });
    if (demo) await installDemoBridge(self.context);
    // No screencast in the trace: the video has it, and it makes saving the trace very slow.
    await self.context.tracing.start({ title: name, screenshots: false, snapshots: true, sources: false });
    await self.newPage();
    return self;
  }

  /** The first tab, or a fresh one after the browser lost it. */
  async newPage() {
    this.crashed = false;
    this.page = await this.context.newPage();
    this.#watch();
  }

  #watch() {
    this.page.on('crash', () => {
      this.crashed = true;
      this.problems.add('crash', 'the browser tab crashed (out of memory?); the next test starts in a new one');
    });
    this.page.on('pageerror', (error) => this.problems.add('exception', error.message.split('\n')[0]));
    this.page.on('console', (message) => {
      if (message.type() !== 'error') return;
      const values = message.args().slice(1).map(String);
      const text = message.text().replace(/%[sdifoO]/g, (mark) => values.shift() ?? mark);
      // The browser's own line for a failed request; the request is already reported with its reason.
      if (/^Failed to load resource/.test(text)) return;
      this.problems.add('console', text.split('\n')[0].slice(0, 400));
    });
    this.page.on('requestfailed', (request) => {
      const reason = request.failure()?.errorText ?? '';
      if (request.url().includes('/api/v2/') || reason.includes('ERR_ABORTED')) return;
      this.problems.add(sameOrigin(request.url(), this.page.url()) ? 'request' : 'external', `${reason} ${request.url().split('?')[0]}`);
    });
    this.page.on('response', (response) => {
      if (response.status() < 400 || response.url().includes('/api/v2/')) return;
      this.problems.add(sameOrigin(response.url(), this.page.url()) ? 'request' : 'external', `HTTP ${response.status()} ${response.url().split('?')[0]}`);
    });
  }

  async banner(text) {
    await this.page.evaluate((value) => window.__uitestBanner?.(value), text).catch(() => undefined);
  }

  /** Waits until the page stopped asking the API and no longer says or shows that it is loading. */
  async settle(timeout = 60_000) {
    const deadline = Date.now() + timeout;
    let quietSince;
    while (Date.now() < deadline) {
      const loading = await this.page
        .locator('.MuiSkeleton-root:visible, .MuiCircularProgress-indeterminate:visible')
        .or(this.page.getByText(/^Loading\b.*(\.{3}|…)$/).filter({ visible: true }))
        .count()
        .catch(() => 0);
      if (this.pending.size > 0 || loading > 0) quietSince = undefined;
      else if (quietSince === undefined) quietSince = Date.now();
      else if (Date.now() - quietSince >= 350) return;
      await new Promise((resolve) => setTimeout(resolve, 70));
    }
    const waiting = [...this.pending].map((call) => `${call.method} ${call.path}`).join(', ');
    throw new Error(`The page is still loading after ${timeout / 1000} s${waiting ? ` (waiting for ${waiting})` : ''}`);
  }

  async screenshot(file) {
    await this.page.screenshot({ path: file, type: 'jpeg', quality: 70 });
  }

  /** Ends the recording and keeps a trace without network data or secrets. */
  async close() {
    const files = {};
    const trace = path.join(this.paths.temp, `${this.name}.zip`);
    await this.context.tracing.stop({ path: trace }).catch(() => undefined);
    const video = this.page.video();
    await this.context.close().catch(() => undefined);
    // A write may still be on its way to the firewall; the cleanup must not overtake it.
    while (this.pending.size > 0) await new Promise((resolve) => setTimeout(resolve, 50));
    if (fs.existsSync(trace)) {
      files.trace = path.join(this.paths.traces, `${this.name}.zip`);
      fs.writeFileSync(files.trace, scrubTrace(fs.readFileSync(trace), this.secrets));
      fs.rmSync(trace, { force: true });
    }
    const recorded = await video?.path().catch(() => undefined);
    if (recorded && fs.existsSync(recorded)) {
      files.video = path.join(this.paths.videos, `${this.name}.webm`);
      fs.renameSync(recorded, files.video);
    }
    return files;
  }
}

const sameOrigin = (a, b) => {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
};

/** Drops the network log and every response body except images, fonts and styles; masks the rest. */
export function scrubTrace(bytes, secrets) {
  const kept = [];
  for (const { name, data } of readZip(bytes)) {
    if (/\.(jpe?g|png|webp|woff2?|ttf)$/i.test(name)) kept.push({ name, data });
    else if (/\.network$/.test(name)) kept.push({ name, data: Buffer.alloc(0) });
    else if (/\.(trace|stacks|css|svg)$/i.test(name)) kept.push({ name, data: Buffer.from(secrets.redact(data.toString('utf8'))) });
  }
  return writeZip(kept);
}

/** Runs in the page before the app: signed-in state, no first-run dialog, and the test banner. */
function prepareWindow(auth) {
  if (window.top !== window) return;
  sessionStorage.setItem('pfsense-auth', auth);
  localStorage.setItem('pfsense-starter-prompt-v1', 'dismissed');
  let banner;
  window.__uitestBanner = (text) => {
    sessionStorage.setItem('uitest-banner', text);
    if (!document.documentElement) return;
    if (!banner?.isConnected) {
      banner = document.createElement('div');
      banner.id = 'uitest-banner';
      banner.setAttribute('aria-hidden', 'true');
      banner.style.cssText =
        'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;' +
        'max-width:90vw;padding:6px 14px;border-radius:6px;background:#111;color:#fff;border:1px solid #fff;' +
        'font:600 13px/1.4 system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      document.documentElement.append(banner);
    }
    banner.textContent = text;
  };
  const restore = () => {
    const text = sessionStorage.getItem('uitest-banner');
    if (text) window.__uitestBanner(text);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', restore);
  else restore();
}
