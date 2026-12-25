import fs from 'node:fs';
import path from 'node:path';

const LABELS = { fail: 'Failed', warn: 'Warning', gap: 'Not in the UI', skip: 'Skipped', pass: 'Passed' };
const ORDER = Object.keys(LABELS);
const html = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cell = (value) => String(value).replace(/\|/g, '\\|').replace(/\s+/g, ' ');
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/** Writes report.md and index.html. Everything passes through the redaction, then onto the disk. */
export function writeReport(dir, run, secrets) {
  const link = (file) => path.relative(dir, file).split(path.sep).join('/');
  const counts = ORDER.map((status) => [status, run.results.filter((r) => r.status === status).length]);
  const facts = [
    ['Tested', run.url],
    ['When', `${run.started} (${seconds(run.ms)})`],
    ['Mode', run.mode],
    ['Browser', run.browser],
    ['Backup before the writes', run.backup],
    ['Signed in again during the run', run.renewals === undefined ? undefined : `${run.renewals} time(s)`],
    ['Cleanup', run.cleanup],
  ].filter(([, value]) => value);
  fs.writeFileSync(path.join(dir, 'report.md'), secrets.redact(markdown(run, counts, facts, link)));
  fs.writeFileSync(path.join(dir, 'index.html'), secrets.redact(page(run, counts, facts, link)));
}

function markdown(run, counts, facts, link) {
  const lines = ['# pfSense UI live test', ''];
  if (run.stopped) lines.push(`**The run did not finish: ${run.stopped}**`, '');
  lines.push(counts.map(([status, n]) => `${LABELS[status]}: ${n}`).join(' · '), '');
  for (const [name, value] of facts) lines.push(`- ${name}: ${value}`);
  for (const note of run.notes) lines.push(`- Note: ${note}`);
  for (const status of ['fail', 'warn', 'gap']) {
    const some = run.results.filter((r) => r.status === status);
    if (some.length === 0) continue;
    lines.push('', `## ${LABELS[status]}`, '');
    for (const r of some) lines.push(`- **${r.area}: ${r.name}**. ${r.notes.join('; ')}${r.screenshot ? ` ([screenshot](${link(r.screenshot)}))` : ''}`);
  }
  if (run.timings?.length) {
    lines.push('', '## Slowest API calls', '', '| Request | Calls | Median | Worst |', '| --- | --- | --- | --- |');
    for (const t of run.timings.slice(0, 20)) lines.push(`| ${cell(t.request)} | ${t.count} | ${t.median} ms | ${t.max} ms |`);
  }
  for (const area of run.areas) {
    lines.push('', `## ${area.title}`, '');
    const files = [area.video && `[video](${link(area.video)})`, area.trace && `[trace](${link(area.trace)})`].filter(Boolean);
    if (files.length > 0) lines.push(files.join(' · '), '');
    lines.push('| Test | Result | Time | Notes |', '| --- | --- | --- | --- |');
    for (const r of run.results.filter((one) => one.area === area.id)) {
      lines.push(`| ${cell(r.name)} | ${LABELS[r.status]} | ${seconds(r.ms)} | ${cell(r.notes.join('; '))} |`);
    }
  }
  return `${lines.join('\n')}\n`;
}

function page(run, counts, facts, link) {
  const rows = (area) =>
    run.results
      .filter((r) => r.area === area.id)
      .map(
        (r) =>
          `<tr class="${r.status}"><td>${html(r.name)}</td><td><b>${LABELS[r.status]}</b></td><td>${seconds(r.ms)}</td><td>${r.notes.map(html).join('<br>')}</td>` +
          `<td>${r.screenshot ? `<a href="${html(link(r.screenshot))}"><img loading="lazy" src="${html(link(r.screenshot))}" alt="Screenshot: ${html(r.name)}"></a>` : ''}</td></tr>`,
      )
      .join('\n');
  const areas = run.areas
    .map(
      (area) =>
        `<h2>${html(area.title)}</h2>` +
        (area.video ? `<p><video controls preload="none" src="${html(link(area.video))}"></video></p>` : '') +
        (area.trace ? `<p><a href="${html(link(area.trace))}">Trace</a>: <code>npx playwright show-trace ${html(link(area.trace))}</code></p>` : '') +
        `<table><thead><tr><th>Test</th><th>Result</th><th>Time</th><th>Notes</th><th>Screenshot</th></tr></thead><tbody>${rows(area)}</tbody></table>`,
    )
    .join('\n');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>pfSense UI live test</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:1200px;padding:0 1rem;color:#1a1a1a;background:#fff}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:.4rem .6rem;text-align:left;vertical-align:top}
img{width:180px;display:block}video{width:100%;max-width:800px}
tr.fail b{color:#b00020}tr.warn b{color:#8a5a00}tr.pass b{color:#1b6e2d}tr.gap b,tr.skip b{color:#555}
.stop{border:2px solid #b00020;padding:.6rem}
</style></head><body>
<h1>pfSense UI live test</h1>
${run.stopped ? `<p class="stop">The run did not finish: ${html(run.stopped)}</p>` : ''}
<p>${counts.map(([status, n]) => `${LABELS[status]}: <b>${n}</b>`).join(' · ')}</p>
<ul>${facts.map(([name, value]) => `<li>${html(name)}: ${html(value)}</li>`).join('')}${run.notes.map((note) => `<li>Note: ${html(note)}</li>`).join('')}</ul>
${areas}
</body></html>
`;
}
