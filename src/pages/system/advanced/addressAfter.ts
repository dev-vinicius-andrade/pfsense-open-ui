import type { Values } from '@/api/modules/systemSettings';

/** Where this page is after the web GUI moved. */
export function addressAfter(settings: Values, current: Pick<Location, 'hostname' | 'pathname' | 'hash'>): string {
  const port = String(settings.port || '');
  const usual = (settings.protocol === 'http' && port === '80') || (settings.protocol === 'https' && port === '443');
  return `${settings.protocol}://${current.hostname}${port && !usual ? `:${port}` : ''}${current.pathname}${current.hash}`;
}
