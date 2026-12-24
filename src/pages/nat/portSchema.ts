import { z } from 'zod';
import { isPortValue } from '@/utils/ports';

const field = (options: { range?: boolean; alias?: boolean }, message: string) =>
  z.string().refine((value) => value.trim() === '' || isPortValue(value, options), { message });

/** A port, a range or a port alias; empty means any. */
export const portSchema = field({}, 'Enter a port (1-65535), a range (e.g. 8080:8090) or a port alias');
/** pfSense maps a range from this first port on, so the field takes no range itself. */
export const singlePortSchema = field({ range: false }, 'Enter one port (1-65535) or a port alias');
export const portRangeSchema = field({ alias: false }, 'Enter a port (1-65535) or a range (e.g. 8080:8090)');
