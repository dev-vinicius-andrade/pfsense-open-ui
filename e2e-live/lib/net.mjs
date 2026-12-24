const toNumber = (ip) => ip.split('.').reduce((sum, part) => sum * 256 + Number(part), 0);
const toText = (n) => [24, 16, 8, 0].map((shift) => Math.floor(n / 2 ** shift) % 256).join('.');

/** An IPv4 address of the subnet that is neither in the DHCP pool nor used; high ones are tried first. */
export function freeAddress({ address, prefix, from, to, taken = [] }) {
  const size = 2 ** (32 - prefix);
  const base = Math.floor(toNumber(address) / size) * size;
  const used = new Set([address, ...taken].filter(Boolean));
  const inPool = (n) => Boolean(from && to) && n >= toNumber(from) && n <= toNumber(to);
  for (let n = base + size - 2; n > base; n -= 1) {
    if (!inPool(n) && !used.has(toText(n))) return toText(n);
  }
  throw new Error('No free address outside the DHCP pool');
}
