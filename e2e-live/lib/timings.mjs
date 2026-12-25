/** API calls grouped by method and path (never the query or body), slowest first. */
export function summarizeTimings(calls) {
  const groups = new Map();
  for (const { method, path, ms } of calls) {
    const key = `${method} ${path}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(ms);
  }
  return [...groups]
    .map(([request, times]) => {
      const sorted = [...times].sort((a, b) => a - b);
      return { request, count: sorted.length, median: sorted[Math.floor(sorted.length / 2)], max: sorted.at(-1) };
    })
    .sort((a, b) => b.median - a.median);
}
