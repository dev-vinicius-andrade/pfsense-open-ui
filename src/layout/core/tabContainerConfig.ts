import { z } from 'zod';
import type { TabContainerConfig } from '../contracts';

const tabSchema = z.object({
  id: z.string(),
  label: z.string(),
  panelRef: z.string(),
});

export const tabContainerConfigSchema = z.object({
  orientation: z.enum(['top', 'bottom', 'left', 'right']),
  tabs: z.array(tabSchema),
}) satisfies z.ZodType<TabContainerConfig>;

export function createDefaultTabContainerConfig(): TabContainerConfig {
  return {
    orientation: 'left',
    tabs: [],
  };
}