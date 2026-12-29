/** Status > System Logs > Firewall > Summary: counts the fields of the filter log lines. */

export interface Summary {
  title: string;
  rows: [value: string, count: number][];
}

/** The fields of one filterlog line, or null when the line is something else. */
export function parseFilterLine(message: string) {
  const f = message.split(',');
  const v4 = f[8] === '4';
  if (!v4 && f[8] !== '6') return null;
  const protocol = (v4 ? f[16] : f[12]) ?? '';
  const ports = /^(tcp|udp)$/i.test(protocol);
  return {
    interface: f[4] ?? '',
    action: f[6] ?? '',
    protocol,
    source: (v4 ? f[18] : f[15]) ?? '',
    destination: (v4 ? f[19] : f[16]) ?? '',
    sourcePort: ports ? (v4 ? f[20] : f[17]) ?? '' : '',
    destinationPort: ports ? (v4 ? f[21] : f[18]) ?? '' : '',
  };
}

const PARTS = [
  ['Actions', 'action'], ['Interfaces', 'interface'], ['Protocols', 'protocol'], ['Source IPs', 'source'],
  ['Destination IPs', 'destination'], ['Source ports', 'sourcePort'], ['Destination ports', 'destinationPort'],
] as const;

export function summarizeFilterLog(messages: string[], top: number): Summary[] {
  const lines = messages.map(parseFilterLine).filter((line) => line !== null);
  return PARTS.map(([title, key]) => {
    const counts = new Map<string, number>();
    for (const line of lines) {
      if (line[key]) counts.set(line[key], (counts.get(line[key]) ?? 0) + 1);
    }
    return { title, rows: [...counts].sort((a, b) => b[1] - a[1]).slice(0, top) };
  });
}
