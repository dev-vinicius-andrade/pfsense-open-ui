import { useEffect } from 'react';
import { bundledFontSchema } from '@/config/schema';
import type { FontFamily } from '@/theme/typography';
import { registerBundledFont } from './bundledFonts';
import { useUserFontStore } from './userFontStore';

/** Makes the chosen app font available. System fonts need nothing; any other loads only when chosen. */
export function useAppFont(fontFamily: FontFamily | undefined): void {
  useEffect(() => {
    if (fontFamily === 'custom') {
      void useUserFontStore.getState().load();
      return;
    }
    const bundled = bundledFontSchema.safeParse(fontFamily);
    if (bundled.success) registerBundledFont(bundled.data);
  }, [fontFamily]);
}
