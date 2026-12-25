import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WriteGuard } from './guard.mjs';
import { RecordedPage, canRecordVideo, launchBrowser, signInThroughPage } from './browser.mjs';
import { Ui } from './ui.mjs';
import { Area } from './area.mjs';
import { cleanup } from './cleanup.mjs';
import { writeReport } from './report.mjs';
import { summarizeTimings } from './timings.mjs';

const RESULTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'results');
const MARKS = { pass: 'ok  ', warn: 'warn', fail: 'FAIL', skip: 'skip', gap: 'gap ' };

const say = (text = '') => process.stdout.write(`${text}\n`);

/**
 * Runs the areas against a target and writes the report; whatever happens, the cleanup comes after.
 * `target` is { backend, box, certificate?, notes }.
 */
export async function testRun({ options, suites, target, session, secrets, demo }) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const dir = path.join(RESULTS, stamp);
  const paths = { dir, ...Object.fromEntries(['screenshots', 'videos', 'traces', 'temp'].map((name) => [name, path.join(dir, name)])) };
  for (const folder of Object.values(paths)) fs.mkdirSync(folder, { recursive: true });

  const started = Date.now();
  const run = {
    url: options.baseUrl,
    started: new Date(started).toLocaleString(),
    mode: options.readOnly ? 'read-only' : 'full',
    results: [],
    areas: [],
    notes: [...target.notes],
    calls: [],
  };
  const guard = new WriteGuard({ readOnly: options.readOnly, fetchList: (listPath) => session.list(listPath) });
  const stop = new AbortController();
  const state = { recorded: undefined, cleaning: false };
  const release = onInterrupt(stop, state);
  let browser;
  let wrote = false;

  const halt = (reason) => {
    run.stopped ??= reason;
    stop.abort();
  };

  try {
    const launched = await launchBrowser({ headless: options.headless, slow: options.slow, certificate: target.certificate });
    browser = launched.browser;
    run.browser = `${launched.name}${options.headless ? ', headless' : ''}`;
    browser.on('disconnected', () => {
      if (!state.cleaning && !stop.signal.aborted) halt('the browser was closed');
    });
    const video = await canRecordVideo(browser, path.join(paths.temp, 'probe'));
    if (!video) run.notes.push('No video: Playwright\'s ffmpeg is missing (npx playwright install ffmpeg). Screenshots and traces are there.');
    if (!secrets.passwordSearchable) {
      run.notes.push('The password is a very common or very short word, so the files were searched for tokens and encoded credentials, but not for the bare word.');
    }

    say('Signing in (this window is not recorded)...');
    await signInThroughPage({ browser, loginUrl: urlFor(options.baseUrl, demo)('/login'), session });
    say('Signed in. Recording starts now.\n');

    await protectInterfaces(guard, session, new URL(options.baseUrl).hostname);

    if (!options.readOnly) {
      run.backup = await target.box.backup(stamp);
      if (run.backup) say(`config.xml was copied to ${run.backup}`);
      wrote = true;
      const swept = await cleanup({ session, guard, box: target.box });
      if (swept.removed.length > 0) run.notes.push(`Removed ${swept.removed.length} test object(s) left over from an earlier run.`);
      if (swept.problems.length > 0) throw new Error(`Leftovers of an earlier run could not be removed: ${swept.problems.join('; ')}`);
    }

    for (const [index, suite] of suites.entries()) {
      if (stop.signal.aborted) break;
      await runSuite({ suite, position: `${index + 1}/${suites.length}`, options, target, session, secrets, demo, guard, video, paths, run, stop, state, browser, halt });
    }
  } catch (error) {
    if (!stop.signal.aborted) run.stopped = secrets.redact(error.message);
  } finally {
    state.cleaning = true;
    await state.recorded?.close().catch(() => undefined);
    if (stop.signal.aborted) run.stopped ??= 'it was interrupted';
    if (wrote) {
      say('\nCleaning up the test objects...');
      const { removed, problems } = await cleanup({ session, guard, box: target.box });
      const left = `${removed.length} left-over object(s) removed`;
      run.cleanup = problems.length === 0 ? `complete, ${left}; config.xml has no uitest_ entry` : `INCOMPLETE, ${left}. ${problems.join('; ')}`;
      run.cleanupFailed = problems.length > 0;
      say(`Cleanup ${secrets.redact(run.cleanup)}`);
    }
    await browser?.close().catch(() => undefined);
    fs.rmSync(paths.temp, { recursive: true, force: true, maxRetries: 5 });
    release();
  }

  run.ms = Date.now() - started;
  run.renewals = session.renewals;
  run.timings = summarizeTimings(run.calls);
  const purged = secrets.purge(dir);
  if (purged.length > 0) run.notes.push(`Deleted because a secret was found inside: ${purged.join(', ')}`);
  dropMissingFiles(run);
  writeReport(dir, run, secrets);
  // The reports are redacted when written; this proves it.
  const leaked = secrets.purge(dir);
  return summary(run, dir, leaked);
}

async function runSuite({ suite, position, options, target, session, secrets, demo, guard, video, paths, run, stop, state, browser, halt }) {
  say(`${suite.title} (${position})`);
  const recorded = await RecordedPage.open({
    browser,
    name: suite.id,
    paths,
    video,
    demo,
    api: { session, guard, secrets, onRefused: () => halt('pfSense refused to renew the sign-in; no further attempt was made') },
  });
  state.recorded = recorded;
  const area = new Area({
    id: suite.id,
    title: suite.title,
    position,
    recorded,
    ui: new Ui(recorded, urlFor(options.baseUrl, demo)),
    box: target.box,
    session,
    readOnly: options.readOnly,
    paths,
    secrets,
    signal: stop.signal,
    results: run.results,
    guard,
    log: (r) => say(`  ${MARKS[r.status]} ${r.name}${r.status === 'pass' ? '' : `\n         ${r.notes.join('\n         ')}`}`),
  });
  area.protectedInterfaces = guard.context.protectedInterfaces;
  try {
    await suite.run(area);
  } catch (error) {
    if (!stop.signal.aborted) {
      run.results.push({ area: suite.id, name: 'the rest of this area', status: 'fail', notes: [secrets.redact(error.message.split('\n')[0])], ms: 0 });
    }
  }
  const files = await recorded.close();
  run.calls.push(...recorded.calls);
  state.recorded = undefined;
  run.areas.push({ id: suite.id, title: suite.title, ...files });
}

/** The box serves the UI with hash routes (#/firewall); the demo has real paths. */
function urlFor(baseUrl, demo) {
  return (route) => (demo ? `${baseUrl}${route.replace(/^\//, '')}` : `${baseUrl}#${route}`);
}

/** WAN, LAN and whatever this computer talks to stay out of every test, by id and by port name. */
async function protectInterfaces(guard, session, hostname) {
  const interfaces = await session.list('/interfaces');
  // An address from DHCP is only in the status, not in the configuration.
  const status = await session.list('/status/interfaces').catch(() => []);
  const entry = status.filter((i) => String(i.ipaddr).split('/')[0] === hostname).map((i) => i.name);
  const own = interfaces.filter((i) => ['wan', 'lan', ...entry].includes(i.id) || i.ipaddr === hostname);
  guard.context.protectedInterfaces = new Set(['wan', 'lan', ...entry, ...own.flatMap((i) => [i.id, i.if])]);
}

/** Ctrl+C stops the tests, not the cleanup. Only a third press gives up on that too. */
function onInterrupt(stop, state) {
  let presses = 0;
  const handler = () => {
    presses += 1;
    if (presses >= 3) {
      say('\nGiven up. Objects named uitest_... may be left; the next run removes them.');
      process.exit(130);
    }
    if (state.cleaning || stop.signal.aborted) {
      say('\nStill cleaning up. Press Ctrl+C once more to give up on that.');
      presses = 2;
      return;
    }
    say('\nStopping. Test objects are removed first...');
    stop.abort();
    void state.recorded?.context.close().catch(() => undefined);
  };
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'];
  for (const signal of signals) process.on(signal, handler);
  return () => signals.forEach((signal) => process.off(signal, handler));
}

function dropMissingFiles(run) {
  for (const item of [...run.results, ...run.areas]) {
    for (const key of ['screenshot', 'video', 'trace']) if (item[key] && !fs.existsSync(item[key])) delete item[key];
  }
}

function summary(run, dir, leaked) {
  const count = (status) => run.results.filter((r) => r.status === status).length;
  say(`\n${count('pass')} passed, ${count('fail')} failed, ${count('warn')} warnings, ${count('gap')} not in the UI, ${count('skip')} skipped`);
  if (run.stopped) say(`The run did not finish: ${run.stopped}`);
  if (leaked.length > 0) say(`Deleted because a secret was found inside: ${leaked.join(', ')}`);
  say(`Report: ${path.join(dir, 'index.html')}`);
  if (run.cleanupFailed) say('WARNING: the cleanup is not complete; see above. The next run tries again.');
  process.exitCode = count('fail') > 0 || run.stopped || run.cleanupFailed || leaked.length > 0 ? 1 : 0;
}
